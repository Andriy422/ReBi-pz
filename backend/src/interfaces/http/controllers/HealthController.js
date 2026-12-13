// INTERFACES: GET /api/health
class HealthController {
  constructor({ checkHealth }) {
    this.checkHealth = checkHealth;
  }

  check = async (req, res, next) => {
    try {
      const result = await this.checkHealth.execute();
      res.status(result.status === 'ok' ? 200 : 503).json(result);
    } catch (err) {
      next(err);
    }
  };
}
module.exports = { HealthController };
