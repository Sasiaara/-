# புத்தகக் கூடு – Tamil bookstore (demo)

Static site: HTML + CSS + JavaScript, no libraries, no server, no network calls.

Run: `python3 -m http.server 8000` in this folder, open http://localhost:8000
(or just open index.html, or upload the folder to any static host).

Features: home shelves, 6 categories, offers and 2026 new arrivals, search (title/author), sort, in-stock filter,
book page, cart with quantities, free-shipping progress (over Rs 1000), wishlist, "notify me" for out-of-stock/upcoming,
checkout form with validation, local order history, delivery/returns/privacy pages.

Data: edit data.js (title t, author a, category c, price p, discount d, status s, year y, blurb b).
Everything (cart, wishlist, orders) is saved only in the visitor's browser (localStorage).

Not included (needs a backend): real accounts/login, real payments, stock sync, emails.
Catalogue titles are public-domain classics; prices and stock are made-up. Write your own policies before going live.
