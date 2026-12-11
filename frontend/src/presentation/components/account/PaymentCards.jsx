import Button from '../Button'
import './Account.css'

// Номери карток тут не збираються: платіжні дані вводяться лише на стороні платіжного провайдера.
export default function PaymentCards() {
  return (
    <div className="acc-empty">
      <h2>Платіжні картки</h2>
      <p>
        Збережені картки зʼявляться після підключення онлайн-оплати. Дані картки вводяться безпечно на стороні
        платіжного сервісу й не зберігаються на нашому сайті.
      </p>
      <Button type="button" variant="secondary" disabled>
        + Додати картку
      </Button>
    </div>
  )
}
