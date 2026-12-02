# Hospitality POS

An educational point-of-sale workspace for learning common restaurant and hotel operations. It provides a general practice environment rather than representing a specific business or case study.

## Practice workflows

- Enter table orders and follow them through kitchen preparation.
- Route drink items to a Bar Manager for approval; beverage stock is deducted only after approval.
- Let managers and administrators add food and drinks to the waiter menu and add rooms to housekeeping.
- Add and restock products in the appropriate food or beverage categories; accountants review kitchen supply requests before the matching storekeeper issues stock.
- Show low-stock alerts to the accountant and the storekeeper responsible for that inventory category.
- Track inventory movements, housekeeping room status, payments, reports, staff roles and team activity.
- Require a profile picture for new employee accounts. Staff can click their profile photo in Settings to select a replacement, preview it, then confirm with **Change profile picture**; pictures are resized and stored with the training data.
- Use Team Chat for role-limited staff messages: managers and administrators can contact all staff; bar, kitchen, food/beverage storekeepers and accountants can message waiters. Waiters cannot initiate direct messages to managers or administrators, but can read incoming messages from them.
- Notify recipients of new team messages through the in-app notification bell and a clickable notice; unread messages are highlighted green until their conversation is opened.
- Let every staff role submit suggestions; only managers and administrators see the suggestion inbox in the app.

## Run locally

```sh
npm install
npm run dev
```

Use `npm run build` to create a production build and `npm run lint` to check the source.

This educational version is frontend-only. Practice accounts, profile pictures, operational data, chat messages and suggestions are stored in the browser's local storage; no backend or real-time messaging service is connected. Suggestion visibility is role-limited in the app, but browser storage is not secure enough for confidential production use. Use **Reset training data** in Settings to restore the starter data.
