const { requireRole } = require('../middleware/auth');
const { uploadPhotos, uploadDocument } = require('../upload');
const { schemas, parse } = require('../schemas');

function rentalRoutes(router, services, authenticate) {
  const { bookings, bookingRepository, fleet, admin, referenceRepository, quote, database } = services;
  const json = (fn) => async (req, res, next) => {
    try {
      res.json(await fn(req));
    } catch (err) {
      next(err);
    }
  };
  const articles = (admin) =>
    json(async () => {
      const { rows } = await database.query(
        `SELECT slug,title,excerpt,body,published_at AS date,visible,
      GREATEST(1,ceil(length(array_to_string(body,' '))/1000.0))::int AS "readMinutes"
      FROM articles WHERE visible OR $1 ORDER BY published_at DESC`,
        [admin],
      );
      return rows;
    });
  router.get('/articles', articles(false));
  router.post(
    '/auth/close',
    authenticate,
    json(async ({ user, body }) => {
      const { email } = parse(schemas.closeAccount, body);
      const { conflict, forbidden } = require('../../../domain/errors');
      if (user.role === 'admin' || user.email !== email) throw forbidden('Перевірте адресу профілю');
      return database.transaction(async (client) => {
        await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [user.id]);
        const { rowCount } = await client.query(
          "SELECT id FROM bookings WHERE (tenant_id=$1 OR landlord_id=$1) AND status IN ('pending','active') LIMIT 1",
          [user.id],
        );
        if (rowCount) throw conflict('Спершу завершіть або скасуйте відкриті бронювання');
        await client.query(
          `UPDATE users SET deleted_at=now(),google_sub=NULL,full_name=NULL,avatar_url=NULL,phone=NULL,
        email_notifications=false,email='deleted-'||id||'@rebi.invalid' WHERE id=$1`,
          [user.id],
        );
        await client.query("UPDATE vehicles SET status='retired' WHERE owner_id=$1", [user.id]);
        await client.query('UPDATE rental_stations SET is_active=false WHERE owner_id=$1', [user.id]);
        await client.query('DELETE FROM favorites WHERE user_id=$1', [user.id]);
        return { closed: true };
      });
    }),
  );
  router.get(
    '/stations',
    json(() => referenceRepository.listStations()),
  );
  router.get(
    '/accessories',
    json(() => referenceRepository.listAccessories()),
  );
  router.post(
    '/quote',
    json(async (req) => {
      const { rentalAmount, accessoriesAmount, totalAmount, currency, days, hours, accessoryItems, available } =
        await quote.execute({ input: parse(schemas.quote, req.body) });
      return { rentalAmount, accessoriesAmount, totalAmount, currency, days, hours, accessoryItems, available };
    }),
  );

  router.use('/favorites', authenticate);
  router.get(
    '/favorites',
    json(async ({ user }) => {
      const { rows } = await database.query('SELECT vehicle_id FROM favorites WHERE user_id=$1', [user.id]);
      return rows.map((r) => r.vehicle_id);
    }),
  );
  router.post(
    '/favorites/:id',
    json(async ({ user, params, body }) => {
      const { id } = parse(schemas.idParams, params);
      const favorite = parse(schemas.favorite, body);
      await database.query(
        favorite.selected
          ? 'INSERT INTO favorites (user_id,vehicle_id) VALUES ($1,$2) ON CONFLICT DO NOTHING'
          : 'DELETE FROM favorites WHERE user_id=$1 AND vehicle_id=$2',
        [user.id, id],
      );
      return favorite;
    }),
  );

  router.use('/bookings', authenticate);
  router.post('/bookings', bookings.create);
  router.get('/bookings', bookings.mine);
  router.get('/bookings/:id', bookings.get);
  router.get('/chats', authenticate, json(({ user }) => bookingRepository.chats(user.id)));
  router.get('/chats/unread', authenticate, json(({ user }) => bookingRepository.unread(user.id)));
  router.get('/bookings/:id/messages', json(({ user, params, query }) => {
    const { id } = parse(schemas.idParams, params);
    const { before } = parse(schemas.messagePage, query);
    return bookingRepository.thread(id, user.id, before);
  }));
  router.post('/bookings/:id/messages/read', json(({ user, params, body }) => {
    const { id } = parse(schemas.idParams, params);
    const { ids } = parse(schemas.readMessages, body);
    return bookingRepository.markRead(id, user.id, ids);
  }));
  router.post('/bookings/:id/messages', json(({ user, params, body }) => {
    const { id } = parse(schemas.idParams, params);
    return bookingRepository.sendMessage(id, user.id, parse(schemas.message, body));
  }));
  router.post('/bookings/:id/cancel', bookings.cancel);
  router.post('/bookings/:id/extend', bookings.extend);
  router.post('/bookings/:id/complete', bookings.complete);

  router.use('/landlord', authenticate, requireRole('landlord'));
  router.get('/landlord/bookings', bookings.forLandlord);
  router.post('/landlord/bookings/:id/handover', bookings.handover);
  router.post('/landlord/bookings/:id/confirm', bookings.confirm);
  router.get('/landlord/vehicles', fleet.listVehicles);
  router.post('/landlord/vehicles', fleet.createVehicle);
  router.get('/landlord/vehicles/:id', fleet.getVehicle);
  router.post('/landlord/vehicles/:id', fleet.updateVehicle);
  router.post('/landlord/vehicles/:id/status', fleet.setStatus);
  router.post('/landlord/vehicles/:id/tariffs', fleet.updateTariffs);
  router.post('/landlord/vehicles/:id/photos', uploadPhotos, fleet.addPhotos);
  router.post('/landlord/vehicles/:id/documents', uploadDocument, fleet.addDocument);
  router.get('/landlord/stations', fleet.listStations);
  router.post('/landlord/stations', fleet.createStation);
  router.post('/landlord/stations/:id', fleet.updateStation);
  router.get('/landlord/calendar', fleet.calendar);
  router.get('/landlord/analytics', fleet.analytics);

  router.use('/admin', authenticate, requireRole('admin'));
  router.get('/admin/articles', articles(true));
  router.post(
    '/admin/articles',
    json(async ({ body }) => {
      const a = parse(schemas.article, body);
      await database.query(
        `INSERT INTO articles(slug,title,excerpt,body,visible) VALUES ($1,$2,$3,$4,$5)
      ON CONFLICT(slug) DO UPDATE SET title=EXCLUDED.title,excerpt=EXCLUDED.excerpt,body=EXCLUDED.body,visible=EXCLUDED.visible`,
        [a.slug, a.title, a.excerpt, a.body, a.visible],
      );
      return a;
    }),
  );
  router.get(
    '/admin/stats',
    json(
      async () =>
        (
          await database.query(`
    SELECT count(*) AS total,count(*) FILTER(WHERE status='active') AS active,
    count(*) FILTER(WHERE status='completed') AS completed FROM bookings`)
        ).rows[0],
    ),
  );
  router.get('/admin/stations', fleet.listStations);
  router.post('/admin/stations', fleet.createStation);
  router.post('/admin/stations/:id', fleet.updateStation);
  router.get('/admin/users', admin.users);
  router.post('/admin/users/:id/blacklist', admin.blacklist);
  router.get(
    '/admin/vehicles',
    json(async (req) => {
      const { page, limit } = parse(schemas.moderationQueueQuery, req.query);
      const { rows } = await database.query(
        `SELECT id,brand,model,is_blocked AS "isBlocked",count(*) OVER() AS total FROM vehicles
       WHERE status<>'retired' AND moderation_status IN ('approved','published') ORDER BY id DESC LIMIT $1 OFFSET $2`,
        [limit, (page - 1) * limit],
      );
      return { items: rows, pages: Math.ceil((rows[0]?.total || 0) / limit) };
    }),
  );
  router.get('/admin/queue', admin.queue);
  router.get('/admin/vehicles/:id/documents', admin.documents);
  router.get('/admin/documents/:id', admin.documentFile);
  router.post('/admin/vehicles/:id/approve', admin.approve);
  router.post('/admin/vehicles/:id/reject', admin.reject);
  router.post('/admin/vehicles/:id/block', admin.block);
  router.post('/admin/vehicles/:id/unblock', admin.unblock);
  router.get(
    '/admin/bookings',
    json(async (req) => {
      const { page, limit } = parse(schemas.myBookingsQuery, req.query);
      const { rows } = await database.query(
        `SELECT b.id,b.status,b.start_at AS "startAt",b.end_at AS "endAt",
      v.brand,v.model,b.total_amount AS "totalAmount",count(*) OVER() AS total
      FROM bookings b JOIN vehicles v ON b.vehicle_id=v.id ORDER BY b.id DESC LIMIT $1 OFFSET $2`,
        [limit, (page - 1) * limit],
      );
      return { items: rows, pages: Math.ceil((rows[0]?.total || 0) / limit) };
    }),
  );
}
module.exports = { rentalRoutes };
