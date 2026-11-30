import { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardList, Package, PackageX, Printer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/DataContext';
import { formatTime } from '../utils/format';
import { EmptyState, PageHeader, StatusBadge } from '../components/ui';

function getOrderBeverages(order) {
  return order.items.filter((item) => item.category === 'Drinks');
}

function getStockLine(item, inventory, menuItems) {
  const menuItem = menuItems.find((entry) => entry.id === item.id);
  return inventory.find((entry) =>
    entry.id === menuItem?.inventoryItemId && entry.category === 'Beverages',
  );
}

export default function BarOrders() {
  const { user } = useAuth();
  const { orders, inventory, menuItems, approveBeverageOrder, advanceOrder } = useAppData();
  const [toast, setToast] = useState('');

  const beverageOrders = useMemo(
    () => orders.filter((order) => getOrderBeverages(order).length > 0),
    [orders],
  );
  const waitingOrders = beverageOrders.filter((order) => order.beverageStatus === 'pending');
  const approvedOrders = beverageOrders.filter((order) => order.beverageStatus === 'approved');

  const escapeHtml = (value) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');

  const printBarTicket = (order) => {
    const beverages = getOrderBeverages(order);
    if (beverages.length === 0) {
      setToast('This order has no beverage items.');
      return;
    }

    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) {
      setToast('Allow pop-ups in the browser to print the bar ticket.');
      return;
    }

    const itemsHtml = beverages.map((item) => `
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
          <title>Bar Ticket ${escapeHtml(order.id)}</title>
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
              <div class="ticket-title">BAR</div>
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
              <span>Status: ${escapeHtml(order.beverageStatus)}</span>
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
    setToast(`Printing bar ticket ${order.id}.`);
  };

  const approveOrder = (order) => {
    const result = approveBeverageOrder(order.id, user.name, user.role);
    if (!result.success) {
      setToast(result.error);
      return;
    }
    setToast(`Beverage items for ${order.id} approved. Waiting for the storekeeper to issue stock.`);
  };

  const completeOrder = (order) => {
    advanceOrder(order.id, 'completed', user.name);
    setToast(`${order.id} marked as completed.`);
  };

  return (
    <>
      <PageHeader
        title="Bar orders"
        subtitle="Review waiter beverage orders. Bar approval is separate from stock issue; the Beverage Storekeeper issues stock."
      />

      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={17} /> {toast}
        </div>
      )}

      <div className="summary-grid">
        <div className="mini-stat">
          <span className="stat-icon tone-warning"><ClipboardList size={18} /></span>
          <div><strong>{waitingOrders.length}</strong><small>Waiting for approval</small></div>
        </div>
        <div className="mini-stat">
          <span className="stat-icon tone-success"><CheckCircle2 size={18} /></span>
          <div><strong>{approvedOrders.length}</strong><small>Approved beverage orders</small></div>
        </div>
        <div className="mini-stat">
          <span className="stat-icon tone-info"><Package size={18} /></span>
          <div><strong>{inventory.filter((item) => item.category === 'Beverages').length}</strong><small>Beverage products tracked</small></div>
        </div>
        <div className="mini-stat">
          <span className="stat-icon tone-danger"><PackageX size={18} /></span>
          <div>
            <strong>{inventory.filter((item) => item.category === 'Beverages' && item.qty <= item.threshold).length}</strong>
            <small>Low beverage products</small>
          </div>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h3>Waiting for Bar Manager</h3>
            <p>Bar approval does not deduct stock; only the storekeeper can issue it.</p>
          </div>
          <span className="badge badge-warning">{waitingOrders.length} waiting</span>
        </div>
        {waitingOrders.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No beverage orders waiting"
            description="New waiter orders containing drinks will appear here."
          />
        ) : (
          <div className="bar-order-list">
            {waitingOrders.map((order) => {
              const beverages = getOrderBeverages(order);
              const unavailable = beverages
                .map((item) => ({ item, stock: getStockLine(item, inventory, menuItems) }))
                .find(({ item, stock }) => !stock || stock.qty < item.qty);
              const unavailableReason = !unavailable
                ? ''
                : !unavailable.stock
                  ? `Add a matching beverage product for ${unavailable.item.name} before approval.`
                  : `Not enough ${unavailable.stock.name}: ${unavailable.stock.qty} ${unavailable.stock.unit} available, ${unavailable.item.qty} required.`;

              return (
                <article className="card bar-order-card" key={order.id}>
                  <div className="bar-order-head">
                    <div>
                      <strong>{order.id} · {order.tableName}</strong>
                      <span className="cell-sub">Entered by {order.waiter} · {formatTime(order.createdAt)}</span>
                    </div>
                    <StatusBadge status="pending" />
                  </div>
                  <div className="bar-order-items">
                    {beverages.map((item) => {
                      const stock = getStockLine(item, inventory, menuItems);
                      return (
                        <div className="bar-order-item" key={item.id}>
                          <span><strong>{item.qty} × {item.name}</strong></span>
                          <span className="muted">
                            {stock ? `${stock.qty} ${stock.unit} available` : 'No linked stock item'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  {unavailableReason && (
                    <p className="form-error bar-stock-warning">{unavailableReason}</p>
                  )}
                  <div className="bar-order-actions">
                    <span className="muted">Bar approval sends the order to the Beverage Storekeeper.</span>
                    <div className="ticket-actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => printBarTicket(order)}
                      >
                        <Printer size={14} /> Print large
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        title="Approve beverage order for storekeeper issue"
                        onClick={() => approveOrder(order)}
                      >
                        <CheckCircle2 size={16} /> Approve beverages
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h3>Approved beverages</h3>
            <p>Stock is deducted only after the Beverage Storekeeper issues these orders.</p>
          </div>
          <span className="badge badge-success">{approvedOrders.length} approved</span>
        </div>
        {approvedOrders.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No approved beverage orders yet"
            description="Completed beverage approvals will be listed here."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Order</th><th>Table</th><th>Beverages</th><th>Waiter</th><th>Approved by</th><th>Approved at</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {approvedOrders.slice(0, 10).map((order) => (
                  <tr key={order.id}>
                    <td><strong>{order.id}</strong></td>
                    <td>{order.tableName}</td>
                    <td>{getOrderBeverages(order).map((item) => `${item.qty} × ${item.name}`).join(', ')}</td>
                    <td>{order.waiter}</td>
                    <td>{order.beverageApprovedBy || 'Previously completed'}</td>
                    <td className="muted">{order.beverageApprovedAt ? formatTime(order.beverageApprovedAt) : '—'}</td>
                    <td>
                      <StatusBadge status={order.status} />
                    </td>
                    <td>
                      <div className="ticket-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => printBarTicket(order)}
                        >
                          <Printer size={14} /> Print large
                        </button>
                        {order.status !== 'completed' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => completeOrder(order)}
                          >
                            Complete order
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
