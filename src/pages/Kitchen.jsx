import {
  BellRing,
  ChefHat,
  CheckCircle2,
  Flame,
  Inbox,
  PackagePlus,
  Printer,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/DataContext';
import { formatTime, timeAgo } from '../utils/format';
import { EmptyState, Modal, PageHeader, StatusBadge } from '../components/ui';

const COLUMNS = [
  {
    key: 'pending',
    title: 'New orders',
    icon: Inbox,
    tone: 'warning',
    action: 'Start preparing',
    next: 'preparing',
  },
  {
    key: 'preparing',
    title: 'Preparing',
    icon: Flame,
    tone: 'info',
    action: 'Mark as ready',
    next: 'ready',
  },
  {
    key: 'ready',
    title: 'Ready to serve',
    icon: BellRing,
    tone: 'violet',
    action: 'Complete order',
    next: 'completed',
  },
];

export default function Kitchen() {
  const { user } = useAuth();
  const { orders, advanceOrder, inventory, createStockRequest, stockRequests = [] } = useAppData();
  const [requestOpen, setRequestOpen] = useState(false);
  const [itemId, setItemId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [note, setNote] = useState('');
  const [requestError, setRequestError] = useState('');
  const [toast, setToast] = useState('');

  const kitchenOrders = orders.filter((order) =>
    order.items.some((item) => item.category === 'Food'),
  );
  const completedToday = kitchenOrders.filter((order) => order.status === 'completed').length;
  const openRequests = stockRequests.filter((request) =>
    ['pending', 'awaiting_approval', 'approved'].includes(request.status),
  ).length;

  const escapeHtml = (value) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');

  const printKitchenTicket = (order) => {
    const foodItems = order.items.filter((item) => item.category === 'Food');
    if (foodItems.length === 0) {
      setToast('This order has no kitchen food items.');
      return;
    }

    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) {
      setToast('Allow pop-ups in the browser to print the kitchen ticket.');
      return;
    }

    const itemsHtml = foodItems.map((item) => `
      <li>
        <span class="quantity">${escapeHtml(item.qty)}×</span>
        <span class="item-name">${escapeHtml(item.name)}</span>
      </li>
    `).join('');

    printWindow.document.write(`
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Kitchen Ticket ${escapeHtml(order.id)}</title>
          <style>
            @page { size: A4 portrait; margin: 12mm; }
            * { box-sizing: border-box; }
            body { margin: 0; color: #111; font-family: Arial, sans-serif; }
            .ticket { min-height: 270mm; border: 5px solid #111; padding: 18mm; }
            .ticket-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; border-bottom: 4px solid #111; padding-bottom: 12px; }
            .ticket-title { font-size: 38pt; line-height: 1; font-weight: 800; }
            .order-id { max-width: 55%; font-size: 26pt; line-height: 1.1; text-align: right; font-weight: 800; }
            .destination { margin: 18px 0 12px; font-size: 32pt; font-weight: 800; }
            .waiter { margin-bottom: 16px; font-size: 16pt; }
            ul { margin: 0; padding: 0; list-style: none; border-top: 3px solid #111; }
            li { display: flex; align-items: center; gap: 16px; border-bottom: 3px solid #111; padding: 14px 8px; }
            .quantity { min-width: 110px; font-size: 34pt; font-weight: 900; }
            .item-name { font-size: 30pt; line-height: 1.05; font-weight: 800; }
            .note { margin-top: 18px; border: 4px solid #111; padding: 14px; font-size: 24pt; font-weight: 800; }
            .note-label { display: block; margin-bottom: 8px; font-size: 16pt; text-transform: uppercase; }
            .footer { display: flex; justify-content: space-between; margin-top: 18px; font-size: 14pt; }
          </style>
        </head>
        <body>
          <article class="ticket">
            <header class="ticket-header">
              <div class="ticket-title">KITCHEN</div>
              <div class="order-id">${escapeHtml(order.id)}</div>
            </header>
            <div class="destination">${escapeHtml(order.tableName)}</div>
            <div class="waiter">Waiter: ${escapeHtml(order.waiter)}</div>
            <ul>${itemsHtml}</ul>
            ${order.note ? `
              <div class="note">
                <span class="note-label">Order note</span>
                ${escapeHtml(order.note)}
              </div>
            ` : ''}
            <footer class="footer">
              <span>Status: ${escapeHtml(order.status)}</span>
              <span>Ordered: ${escapeHtml(formatTime(order.createdAt))}</span>
            </footer>
          </article>
        </body>
      </html>
    `);
    printWindow.addEventListener('afterprint', () => printWindow.close(), { once: true });
    printWindow.onload = () => printWindow.print();
    printWindow.document.close();
    printWindow.focus();
    setToast(`Printing kitchen ticket ${order.id}.`);
  };

  const submitRequest = (event) => {
    event.preventDefault();
    const amount = Number(quantity);
    if (!itemId || !Number.isInteger(amount) || amount <= 0) {
      setRequestError('Choose an item and enter a whole quantity greater than zero.');
      return;
    }
    createStockRequest({ itemId, quantity: amount, requestedBy: user.name, note: note.trim() });
    setRequestOpen(false);
    setItemId('');
    setQuantity('1');
    setNote('');
    setRequestError('');
    setToast('Supply request sent for accountant approval and stock issue.');
  };

  return (
    <>
      <PageHeader
        title="Kitchen board"
        subtitle="Food items from waiter orders are sent here for preparation."
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setRequestOpen(true)}>
              <PackagePlus size={16} /> Request supplies
              {openRequests > 0 && <span className="button-count">{openRequests}</span>}
            </button>
            <span className="live-pill"><span className="live-dot" /> Live</span>
          </>
        }
      />

      {toast && <div className="toast" role="status"><CheckCircle2 size={17} />{toast}</div>}

      <div className="kitchen-summary">
        {COLUMNS.map((column) => {
          const count = kitchenOrders.filter((order) => order.status === column.key).length;
          return (
            <div className="mini-stat" key={column.key}>
              <span className={`stat-icon tone-${column.tone}`}>
                <column.icon size={18} />
              </span>
              <div>
                <strong>{count}</strong>
                <small>{column.title}</small>
              </div>
            </div>
          );
        })}
        <div className="mini-stat">
          <span className="stat-icon tone-success">
            <CheckCircle2 size={18} />
          </span>
          <div>
            <strong>{completedToday}</strong>
            <small>Completed today</small>
          </div>
        </div>
      </div>

      <div className="kanban">
        {COLUMNS.map((column) => {
          const tickets = kitchenOrders.filter((order) => order.status === column.key);
          return (
            <section className="kanban-col" key={column.key}>
              <header className="kanban-head">
                <span className={`kanban-icon tone-${column.tone}`}>
                  <column.icon size={16} />
                </span>
                <strong>{column.title}</strong>
                <span className="kanban-count">{tickets.length}</span>
              </header>

              <div className="kanban-body">
                {tickets.length === 0 ? (
                  <EmptyState
                    icon={ChefHat}
                    title="No tickets"
                    description="Orders will show up here automatically."
                  />
                ) : (
                  tickets.map((order) => (
                    <article className="ticket" key={order.id}>
                      <div className="ticket-head">
                        <div>
                          <strong>{order.id}</strong>
                          <small>{order.tableName} · {order.waiter}</small>
                        </div>
                        <StatusBadge status={order.status} />
                      </div>

                      <ul className="ticket-items">
                        {order.items.filter((item) => item.category === 'Food').map((item) => (
                          <li key={item.id}>
                            <span className="ticket-qty">{item.qty}×</span>
                            {item.name}
                          </li>
                        ))}
                      </ul>

                      {order.note && (
                        <p className="ticket-note">Note: {order.note}</p>
                      )}

                      <div className="ticket-foot">
                        <span title={formatTime(order.createdAt)}>{timeAgo(order.createdAt)}</span>
                        <div className="ticket-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            onClick={() => printKitchenTicket(order)}
                          >
                            <Printer size={14} /> Print large
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => advanceOrder(order.id, column.next, user.name)}
                          >
                            {column.action}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>
      <Modal
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        title="Request supplies"
        subtitle="Send a supply request for approval. The matching food or beverage stockkeeper will issue approved items."
      >
        <form className="user-form" onSubmit={submitRequest}>
          <label className="field">
            <span>Ingredient or supply</span>
            <select value={itemId} onChange={(event) => setItemId(event.target.value)} autoFocus>
              <option value="">Select an inventory item</option>
              {inventory.map((item) => (
                <option key={item.id} value={item.id}>{item.name} · {item.qty} {item.unit} available</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Quantity needed</span>
            <input type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          </label>
          <label className="field">
            <span>Note (optional)</span>
            <textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Preparation or timing details" />
          </label>
          {requestError && <div className="form-error">{requestError}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setRequestOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary"><PackagePlus size={16} /> Send request</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
