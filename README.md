<div align="center">

<img src="navImg/logo.png" alt="Point of Sale Logo" width="110" />

# POINT OF SALE (POS) SYSTEM

**An installable browser and Android Point of Sale app with local database storage and zero backend requirements.**

[🌐 Live Website](point-of-sale-system-theta.vercel.app) • [📱 Download App](https://drive.google.com/drive/folders/1hGkb5EdgaZ0SNlSSG0kB076WioJo5pz0?usp=sharing)

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![jQuery](https://img.shields.io/badge/jQuery_3.6.0-0769AD?style=for-the-badge&logo=jquery&logoColor=white)
![PWA](https://img.shields.io/badge/PWA_%26_Android_TWA-5A0FC8?style=for-the-badge&logo=android&logoColor=white)

</div>

---

## Links

* **Website:** `[Insert Live Website URL]`
* **Downloadable App:** `[Insert Android APK / App Download URL]`

## The Register Is Open

This is a browser-based **Point of Sale (POS)** system built for small shops and stalls that want reliable order billing, inventory tracking, and printable receipts without paying for a backend server or cloud database. Cashiers can ring up items, apply discounts, calculate change, and print receipts from a browser or an installed Android app, while store owners manage stock, sales reports, and PIN security directly on the device.

Built with zero build steps or heavy frameworks, all data stays locally on the device (`pos_db`) so the register keeps running even without an internet connection.

## The Shop Tools

* **Frontend & UI:** Vanilla HTML5, CSS3 (Flexbox, Grid, responsive breakpoints), ES2017+ JavaScript, and a local copy of jQuery 3.6.0 (`vendor/jquery-3.6.0.min.js`) for fast DOM updates and touch-friendly controls.
* **Local Storage Engine:** Browser `IndexedDB` (`db.js` / `PosDB`) with four object stores (`stock`, `sales`, `sales_items`, `settings`), plus `localStorage` for store info and `sessionStorage` for active admin sessions.
* **Admin PIN Security:** Web Crypto API (`SHA-256` PIN hashing in `auth.js` / `PosAuth`) with a numeric keypad lock screen protecting stock, sales reports, and store settings.
* **App Caching & Packaging:** Service Worker (`sw.js`), Web App Manifest (`manifest.json`), and install prompt helper (`pwa.js`) for home-screen/desktop installation.
* **Hosting & Android TWA:** Configured for static hosting on Vercel (`vercel.json`) and wrapped as a full-screen Android Trusted Web Activity using Digital Asset Links (`.well-known/assetlinks.json`).

## Register & Store Features

* **Fast Cashier Billing (`billing.html`):** Filter items by drag-scrollable category tabs, search by name or category, tap cards to build the order, switch between dine-in and takeout, step discounts in 5% increments, and enter cash tendered on a 12-key keypad.
* **Atomic Sales & Printable Receipts (`receipt.html`, `day_end.html`):** Saves each sale and its line items together in IndexedDB (`PosDB.createSale`), opens a print-ready thermal-style receipt, and generates daily end-of-day summaries using local wall-clock dates.
* **Inventory & Sales Dashboard (`add_item.html`, `dashboard.html`):** Add items with category autocomplete and photos (up to 5 MB), view daily KPIs (order count, revenue, average order, items sold), filter by date range, and export CSV reports.
* **Admin Controls & Installable App (`settings.html`):** Customize store details with live receipt preview, change the admin PIN, lock the session, trigger a PIN-confirmed database reset, and install the app directly on your device.

## How to Use

1. **Open the Register:** Launch the app (`billing.html`) to browse categories, search products, and tap items to add them to the current bill.
2. **Apply Discounts & Cash:** Set order type (dine-in or takeout), adjust discount percentages, and punch in cash tendered on the keypad.
3. **Checkout & Print:** Complete the sale to save it locally and open `receipt.html` for printing.
4. **Manage Stock & Reports:** Unlock admin pages with the PIN (default `1234` on first setup) to add stock items, review daily sales, or export a CSV report.
5. **Install on Device:** Use the install option in `settings.html` (or your browser's install prompt) to add the app to your desktop or Android home screen.

## App Snapshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="/screenshots/billing.png" alt="Cashier Billing Screen" width="100%" />
      <br />
      <em>Cashier Register & Numeric Keypad</em>
    </td>
    <td align="center" width="50%">
      <img src="/screenshots/stock.png" alt="Add Stock Screen" width="100%" />
      <br />
      <em>Inventory & Photo Upload</em>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="/screenshots/dashboard.png" alt="Sales Dashboard" width="100%" />
      <br />
      <em>Daily Sales KPIs & CSV Export</em>
    </td>
    <td align="center" width="50%">
      <img src="/screenshots/settings.png" alt="Store Settings & Install" width="100%" />
      <br />
      <em>Store Settings, PIN Lock & App Install</em>
    </td>
  </tr>
</table>