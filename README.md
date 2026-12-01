# Hospitality POS

An educational point-of-sale workspace for learning common restaurant and hotel operations. It provides a general practice environment rather than representing a specific business or case study.

## Practice workflows

- Enter table orders and follow them through kitchen preparation.
- Route drink items to a Bar Manager for approval; beverage stock is deducted only after approval.
- Let managers and administrators add food and drinks to the waiter menu and add rooms to housekeeping.
- Add and restock products in the appropriate food or beverage categories; accountants review kitchen supply requests before the matching storekeeper issues stock.
- Show low-stock alerts to the accountant and the storekeeper responsible for that inventory category.
- Track inventory movements, housekeeping room status, payments, reports, staff roles and team activity.
- Use Team Chat for role-limited staff messages: waiters can contact the kitchen and bar manager; kitchen and bar staff can contact the manager and accountant. Waiters cannot message managers or accountants directly.
- Notify recipients of new team messages through the in-app notification bell and a clickable notice; unread messages are highlighted green until their conversation is opened.
- Let every staff role submit suggestions; only managers and administrators see the suggestion inbox in the app.

## Run locally

```sh
npm install
npm run dev
```

Use `npm run build` to create a production build and `npm run lint` to check the source.

This educational version is frontend-only. Practice accounts, operational data, chat messages and suggestions are stored in the browser's local storage; no backend or real-time messaging service is connected. Suggestion visibility is role-limited in the app, but browser storage is not secure enough for confidential production use. Use **Reset training data** in Settings to restore the starter data.
