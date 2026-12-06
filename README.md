<div align="center">

# SpareSpot

**Find a parking space near you, or earn money from the one you don't use.**

A full-stack web app that connects drivers who need parking with people who have an empty parking space, like a house driveway, a society slot, a basement or an office lot.

`React 19` · `Vite` · `Tailwind CSS v4` · `Node.js` · `Express 5` · `MongoDB Atlas` · `MapLibre GL` · `Google Gemini AI`

![Welcome screen](docs/screenshots/01-welcome.png)

</div>

---

## Table of contents

1. [The problem](#1-the-problem)
2. [What I built](#2-what-i-built)
3. [Key features](#3-key-features)
4. [Tech stack](#4-tech-stack)
5. [Architecture](#5-architecture)
6. [Database design (ER diagram)](#6-database-design-er-diagram)
7. [Backend API (my own)](#7-backend-api-my-own)
8. [Third-party APIs and services](#8-third-party-apis-and-services)
9. [Page-by-page guide](#9-page-by-page-guide)
10. [AI and smart features](#10-ai-and-smart-features)
11. [Important business rules](#11-important-business-rules)
12. [Getting started](#12-getting-started)
13. [Deployment (Render)](#13-deployment-render)
14. [Project structure](#14-project-structure)
15. [Testing](#15-testing)
16. [Known limits and what's next](#16-known-limits-and-whats-next)
17. [Interview guide: how to explain this project](#17-interview-guide-how-to-explain-this-project)

---

## 1. The problem

Parking in big Indian cities like Delhi and Gurugram is hard.

- **Drivers waste time.** People drive around for 15–20 minutes looking for a space, especially near markets, offices and metro stations. This wastes fuel, adds traffic and leads to wrong parking and fines.
- **Lots of space sits empty.** At the same time, many private spaces stay empty for most of the day. A house driveway is empty while the owner is at work, a society has extra visitor slots, and an office basement is empty on weekends.
- **No easy, trusted way to share.** There is no simple and safe way for an owner to say "my space is free from 9 to 6, book it". There is also no easy way for a driver to find such a space, see the price upfront and get access at the gate.

**In one line:** demand for parking and unused parking supply are in the same place, but nothing connects them.

## 2. What I built

**SpareSpot is a two-sided marketplace for parking**, like Airbnb but for parking spaces.

| Who | What they can do |
| --- | --- |
| **Driver** (needs parking) | Search a place, see spaces on a map that are **open for the whole time they need**, compare prices, drive time and ratings, book and pay, get a **gate code** and directions, cancel and leave a review. |
| **Host** (has a space) | List a space in a 6-step wizard with **suggested prices**, set opening hours, see their spaces on a map, and track **bookings and earnings** on their spaces. |

One account can do both, so the same person can book parking and also rent out their own space.

## 3. Key features

- **Welcome animation.** A 3D-style parking lot where a car drives in and parks. The app then moves smoothly to the login page by itself after 5 seconds.
- **Email login with a one-time code (OTP).** No password needed, and the code is stored hashed. Until an email provider is added, the code is shown on the login screen.
- **Map search.** Price pins, a 5 km / 10 km radius circle, map or satellite view, and a "use my location" button.
- **Opening-hours aware search.** Only spaces that are open for the **entire** from–until window are shown, and **overnight bookings** across midnight work.
- **Real drive time and route.** The route is drawn on the map, with a "Directions" link to Google Maps.
- **No double booking.** Each booking is saved inside a **MongoDB transaction**, so two people can never book the same slot.
- **Clear pricing.** Hourly, daily and monthly rates, plus a fixed ₹10 booking fee, with no hidden costs.
- **Gate code.** After you pay, you see a 4-digit code and the exact address.
- **Cancellation policies.** Flexible, moderate or strict, with automatic refund rules.
- **Reviews and ratings** after a booking.
- **Saved spaces.** Bookmark a space to find it later.
- **Host dashboard.** Earnings this month compared with last month, a list of bookings on your spaces with a filter menu, 10 per page, and smooth page changes.
- **Rent-out wizard.** Six steps, with suggested prices, PIN code lookup, a pin on a map and photos. **Your draft is saved** so you can continue later.
- **AI features (Google Gemini, free tier).** Search in your own words, smart pricing from nearby listings, an "Improve with AI" listing writer and a support chat assistant. See [section 10](#10-ai-and-smart-features).
- **Mobile friendly.** Every page was checked at 320 px and 375 px width, with no sideways scrolling.

## 4. Tech stack

### Frontend (`client/`)

| Tool | Why I used it |
| --- | --- |
| **React 19** | Builds the UI from small reusable components. |
| **Vite 8** | Very fast dev server and build. It also proxies `/api` calls to the backend. |
| **React Router 7** | Moves between pages without reloading. |
| **Tailwind CSS v4** | Quick, consistent styling. Container queries let a card change its layout based on its own width. |
| **MapLibre GL** | Free, open-source interactive maps (pins, circles, routes). No API key needed. |
| **React Hook Form + Zod** | Forms with validation, such as the rent-out wizard and checkout. |
| **Heroicons** | Clean, solid icons. |
| **View Transitions API** | Smooth fade from the welcome page to login. |

### Backend (`server/`)

| Tool | Why I used it |
| --- | --- |
| **Node.js + Express 5** | REST API. Express 5 handles errors in async routes for me. |
| **MongoDB Atlas + Mongoose 9** | Flexible documents, a **geo index** (`2dsphere`) for "near me" search, and **transactions** for safe booking. |
| **Zod** | Checks every request body before it reaches the database. |
| **JSON Web Tokens (JWT)** | Keeps users logged in (valid for 30 days). |
| **Node crypto (HMAC-SHA256)** | Hashes OTP codes so they are never stored in plain text. |
| **Google Gemini API (free tier)** | Powers the AI features: natural-language search, smart pricing, the listing description writer and the support assistant. Called with plain `fetch`; answers come back as JSON checked against a Zod schema. |
| **node:test** | Built-in test runner for the booking rules. |

## 5. Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser (React app)"]
        UI["Pages and components"]
        LS[("localStorage<br/>JWT token")]
    end

    subgraph Server["Node.js + Express API"]
        MW["Auth middleware<br/>(verify JWT)"]
        R["Routes<br/>auth · users · spots · listings · bookings · ai"]
        S["Services<br/>bookingRules · bookings · reviews · auth<br/>ai · aiSearch · aiPricing · aiDescription · aiSupport"]
    end

    DB[("MongoDB Atlas<br/>users · spots · bookings<br/>payments · reviews · otps")]
    AI["Google Gemini API<br/>(free tier, server only)"]

    subgraph Free["Free public services (called from the browser)"]
        T["OpenFreeMap<br/>map tiles"]
        E["Esri<br/>satellite images"]
        P["Photon<br/>place search"]
        N["Nominatim<br/>PIN code to location"]
        IP["India Post<br/>PIN code details"]
        O["OSRM<br/>routes and drive times"]
    end

    UI -- "/api/* + Bearer token" --> MW --> R --> S --> DB
    S -- "AI features" --> AI
    UI --> T & E & P & N & IP & O
    UI <--> LS
```

**How a request flows (example: booking a space)**

1. The driver picks a time and clicks **Reserve**. React calls `POST /api/bookings` with the JWT in the `Authorization` header.
2. The **auth middleware** checks the token and finds the user.
3. **Zod** checks the body: space, start, end and vehicle number.
4. **bookingRules** checks four things:
   - the booking is at least 30 minutes long
   - it is not in the past
   - the space is **open for every minute** of the booking, including overnight
   - it is not on a blocked date
5. Inside a **MongoDB transaction**, the server:
   - looks for an overlapping booking
   - counts free slots
   - creates the booking and its payment
   - creates the 4-digit gate code

   If anything fails, nothing is saved.
6. The server returns the booking, and React shows the confirmation screen with the gate code.

**Design choices worth mentioning**

- **Thin routes, logic in services.** Routes only read the request and send the response. The rules live in `services/`, so they are easy to test.
- **Same rule on both sides.** `isOpenFor()` on the client mirrors `checkAvailability()` on the server. The UI shows the right results, and the server still has the final say.
- **One server, one URL in production.** Express also serves the built React app (`client/dist`), so the site and the API share one address. The client calls `/api/...` with no CORS setup and no API URL to configure. In development, Vite proxies `/api` to the server instead.
- **Map APIs from the browser.** Map tiles, geocoding and routing are called straight from the client. This keeps the server simple and needs no API keys.

## 6. Database design (ER diagram)

```mermaid
erDiagram
    USER ||--o{ SPOT : "hosts (hostId)"
    USER ||--o{ BOOKING : "makes (driverId)"
    USER }o--o{ SPOT : "saves (savedSpots)"
    USER ||--o| LISTING_DRAFT : "has one draft"
    SPOT ||--o{ BOOKING : "is booked in"
    SPOT ||--o{ REVIEW : "receives"
    SPOT }o--o| SOCIETY : "belongs to"
    BOOKING ||--|| PAYMENT : "paid by"
    BOOKING ||--o| REVIEW : "reviewed in"

    USER {
        ObjectId _id
        string name
        string email
        string phone
        string[] roles "driver | host | admin"
        object[] vehicles "number, type"
        ObjectId[] savedSpots
        string kycStatus
    }
    SPOT {
        ObjectId _id
        ObjectId hostId
        ObjectId societyId
        string title
        string spaceType "society | basement | driveway | garage | office | plot | shop"
        string vehicleSize "bike ... van"
        int count "number of slots"
        object pricing "hourly, daily, monthly"
        object availability "schedule, windows[], blockedDates"
        string cancellation "flexible | moderate | strict"
        GeoJSON location "2dsphere index"
        string pincode
        string[] photos
        float rating
        string status
    }
    BOOKING {
        ObjectId _id
        ObjectId spotId
        ObjectId driverId
        string vehicleNo
        date start
        date end
        number amount
        number commission
        number hostEarning
        string otp "gate code, hidden by default"
        string status "pending_payment | booked | active | completed | cancelled"
    }
    PAYMENT {
        ObjectId _id
        ObjectId bookingId
        string method "card | upi"
        number amount
        string status "created | paid | failed | refunded"
        string payoutStatus
    }
    REVIEW {
        ObjectId _id
        ObjectId spotId
        ObjectId bookingId "unique: one review per booking"
        ObjectId driverId
        int rating "1 to 5"
        string comment
    }
    LISTING_DRAFT {
        ObjectId userId "unique"
        object data "half-filled rent-out form"
    }
    SOCIETY {
        ObjectId _id
        string name
        string address
        GeoJSON location
    }
    OTP {
        string key "email"
        string codeHash
        int attempts
        date expiresAt "TTL index auto-deletes"
    }
```

`OTP` stands alone. MongoDB deletes each code automatically when it expires, using a TTL index.

## 7. Backend API (my own)

Base URL: `/api`. A lock (🔒) means you need to be logged in (`Authorization: Bearer <token>`).

### Health and auth

| Method | Endpoint | What it does |
| --- | --- | --- |
| GET | `/health` | Checks that the server is up. |
| POST | `/auth/send-otp` | Sends a 6-digit code to the email. In development, the code comes back as `devCode`. |
| POST | `/auth/verify-otp` | Checks the code and returns a JWT. It creates the account if the email is new. |

### Users

| Method | Endpoint | What it does |
| --- | --- | --- |
| GET | `/users/me` 🔒 | My profile. |
| PATCH | `/users/me` 🔒 | Update name, phone or vehicle. |
| POST | `/users/me/complete` 🔒 | Finish sign-up with name, phone and vehicle. |
| GET | `/users/me/saved` 🔒 | My saved spaces. |
| PUT / DELETE | `/users/me/saved/:spotId` 🔒 | Save or unsave a space. |

### Spaces (search)

| Method | Endpoint | What it does |
| --- | --- | --- |
| GET | `/spots?lat&lng&radius&from&to&monthly` | Spaces near a point that are **open for the whole from–to time**. Each one says whether it is available or booked. |
| GET | `/spots/:id` | Full details of one space. |
| GET | `/spots/:id/reviews` | Reviews and the star breakdown. |

### Listings (host)

| Method | Endpoint | What it does |
| --- | --- | --- |
| GET / PUT / DELETE | `/listings/draft` 🔒 | Load, save or discard the half-filled rent-out form. |
| GET | `/listings/mine` 🔒 | My listed spaces. |
| POST | `/listings` 🔒 | Publish a new space. |

### Bookings

| Method | Endpoint | What it does |
| --- | --- | --- |
| POST | `/bookings` 🔒 | Create and pay for a booking (in a transaction). |
| GET | `/bookings/me` 🔒 | My bookings: upcoming, active and past. Includes gate codes. |
| POST | `/bookings/:id/cancel` 🔒 | Cancel a booking. The refund follows the space's policy. |
| DELETE | `/bookings/:id` 🔒 | Remove a past booking from my list. |
| POST | `/bookings/:id/review` 🔒 | Rate and review after the booking. |
| GET | `/bookings/hosting` 🔒 | Bookings on **my** spaces (host view). |

### AI

| Method | Endpoint | What it does |
| --- | --- | --- |
| POST | `/ai/parse-search` 🔒 | Turns a sentence like "covered parking near Saket tomorrow 6–9pm under ₹80" into a place, times and filters. |
| POST | `/ai/price-suggestion` 🔒 | Suggests hourly, daily and monthly prices for a new listing from live spaces nearby, with reasons. |
| POST | `/ai/listing-description` 🔒 | `kind: description` or `entry`. Rewrites the host's description or entry instructions to be friendly and clear (keeping every fact), or drafts one from the listing details. |
| POST | `/ai/support` 🔒 | The support assistant. It answers from the signed-in driver's own bookings: gate codes, cancellation and refunds, times. |

Each user can make 30 AI requests every 10 minutes.

## 8. Third-party APIs and services

All of these are **free**. Only Gemini needs a key, and that key is free too.

| Service | Used for | Where in the app |
| --- | --- | --- |
| **OpenFreeMap** (`tiles.openfreemap.org`) | The street map style and tiles. | Every map. |
| **Esri World Imagery** (`server.arcgisonline.com`) | Satellite view. | The "Satellite" toggle on maps. |
| **Photon by Komoot** (`photon.komoot.io`) | Place suggestions while you type. | "Park at" search box, rent-out address. |
| **Nominatim / OpenStreetMap** (`nominatim.openstreetmap.org`) | Turns a PIN code into a point on the map. | Rent-out wizard. |
| **India Post PIN API** (`api.postalpincode.in`) | Area, district and state from a PIN code. | Rent-out wizard. |
| **OSRM routing** (`routing.openstreetmap.de`) | Road route and drive time. `/route` draws the line; `/table` gives drive times to many spaces at once. | Find parking, space page. |
| **Google Maps links** (`google.com/maps/dir/`) | Opens turn-by-turn directions. | "Directions" buttons. |
| **MongoDB Atlas** | Cloud database. | Backend. |
| **Google Gemini API** (free tier, needs a free key) | The four AI features. | Backend only (`server/src/services/ai.js`). |
| **Render** (free plan) | Hosting the website and API. | Deployment (section 13). |

## 9. Page-by-page guide

### 9.1 Welcome page (`/welcome`)

![Welcome](docs/screenshots/01-welcome.png)

The first screen a new visitor sees.

- **3D parking scene**, drawn with CSS 3D. It shows a parking lot with marked bays, a parked bike, trees and a **P** sign.
- **Car animation.** A car drives in from the left and parks in the free bay on the right.
- **Heading** "Your parking spot, already waiting", with a short line underneath.
- **"Book your spot" button.** Goes to the login page.
- **"Skip" link** (top right). Leave the animation at any time.
- **Auto-redirect.** It moves to login by itself **5 seconds after the car parks**, using a smooth fade (View Transitions API).
- **Accessibility.** People who turn on "reduce motion" see a still scene.

### 9.2 Log in (`/login`)

![Log in](docs/screenshots/02-login.png)

- **Left panel.** "Your parking earns while you work." with three short benefits (book, earn, safe).
- **Log in / Sign up tabs.** Log in is selected by default.
- **"Welcome Back" form.** An email field and a **Send code** button.
- **Code step.** A 6-digit code box, a resend timer and a link to change the email. The server creates a random 6-digit code and, for now, **shows it on screen** (tap it to fill it in). A wrong code shows *"Wrong code. 4 tries left."*, and the right code logs you in.
- **"Create an account" link** switches to sign up.

### 9.3 Sign up (`/signup`)

![Sign up](docs/screenshots/03-signup.png)

- **Step indicator:** Email → Code → Your details.
- **Email**, then the **6-digit code**.
- **Your details:** full name, mobile number (+91) and vehicle number.
- After sign-up you land on the Home page.

### 9.4 Home (`/`)

![Home](docs/screenshots/04-home.png)

- **Top bar.** A menu button, the SpareSpot logo, and a user menu with your initials, Profile and Log out.
- **Side menu.** Home, Find parking, My bookings, Saved, Bookings & Spaces, Rent out your space, Profile.
- **Hero** "The easier way to find parking", with three badges: Verified hosts, Clear upfront prices, Book by the hour or month.
- **Search card:**
  - **Hourly/Daily** and **Monthly** tabs
  - **Park at** field with live place suggestions (Photon)
  - **Search with AI** button: describe what you need in your own words (see [section 10](#1-search-with-ai-drivers))
  - **From / Until** date and time pickers
  - **Show parking spaces** button
- **Six feature tiles** explaining why to use SpareSpot.
- **AI chat button** (bottom right) opens the support assistant.
- **"Loved by drivers and hosts"**, a scrolling row of reviews.
- **"Parking made easy"**, three cards: search, book, park.
- **About us** with steps 1–3, and the **footer**.

### 9.5 Find parking (`/search`)

![Find parking](docs/screenshots/05-find-parking.png)

**Left side: the results list**

- **Back** button, and "**N spaces within 5 km**".
- **All / Available / Booked** filter (top right), with counts.
- Each **result card** shows:
  - a photo with a **Save** (bookmark) button
  - the area name and "Managed by" host
  - a **Verified** badge
  - **price boxes** (per hour and per month)
  - **feature tags** (Well-lit, CCTV, Covered, EV charging, Overnight available…)
  - **drive time** (from OSRM) and the **rating** pill
  - a **Reserve for ₹X** button, which shows the total for your chosen time, and an info button

**Right side: the map**

- **Map / Satellite** toggle.
- **Price pins.** The colour of the dot shows the rating; booked spaces are grey.
- A **dashed radius circle** with a **Within 5 km / 10 km** switch.
- Zoom buttons and a **locate me** button.

Hovering a card highlights its pin, and clicking a pin opens that space.

**Space panel** (after clicking a space)

![Space panel](docs/screenshots/06-space-panel.png)

- Available badge and an "All spaces" back button.
- Tags and a rating box.
- **Drive / Distance / Spaces** stats.
- "About this space".
- **Reserve** and **Directions** buttons.
- The **road route** is drawn on the map.

### 9.6 Space page (`/spots/:id`)

![Space page](docs/screenshots/07-space-page.png)

- **Title**, for example "Society parking in Karol Bagh, 110005", with "Managed by", an **Instant booking** badge, the rating and the number of bookings.
- **Stats:** Total duration, Total price, Drive time.
- **Photo carousel.**
- **Plan your journey.** Type a starting point or click **Use my location** to see the route and drive time.
- **Ratings and reviews.** The average, a 5-to-1 star bar chart and review cards.
- **Good to know:** access method, slot number and rules.
- **About this space**, with "Close to" landmarks.
- **Opening hours** for each day.
- **Prices:** per hour, per day and per month, plus the ₹10 booking fee.
- **Monthly banner:** "Save up to 50%" by booking monthly.
- **Book with confidence:** verified hosts and free cancellation.
- **Sticky Reserve card** with the total price and the cancellation note.

### 9.7 Checkout (`/spots/:id/book`)

![Checkout](docs/screenshots/08-checkout.png)

- **Heading:** "<Name>, confirm your booking and pay".
- **Booking details:** Arriving, Leaving, Duration.
- **Step 1, phone number:** +91, so the host can reach you.
- **Step 2, details and vehicle:** your name and vehicle number.
- **Step 3, payment:** card or UPI (**test mode**, no real money).
- **Summary card** (right):
  - photo, name and rating
  - **₹rate × hours**, the **booking fee** and the **Total**
  - the free-cancellation note
  - "The exact address and your gate code are shown as soon as you pay."
- **Confirmation screen.** Shows the **gate code**, the full address, directions and the booking details.

### 9.8 My bookings (`/bookings`)

![My bookings](docs/screenshots/09-my-bookings.png)

- **Tabs:** Upcoming, Active, Past, with counts.
- Each **booking card** shows:
  - the place and space type, with a status badge (Booked, Active, Completed, Cancelled)
  - **date** and **time** chips, and the **vehicle number**
  - **Gate code** in large spaced digits
  - the **exact address** and the host's **instructions**
  - **Paid ₹X**
  - **Details**, **Directions** and **Cancel** buttons
- **Past bookings** get a **Rate** button to leave stars and a comment, and a delete option.

### 9.9 Saved (`/saved`)

![Saved](docs/screenshots/10-saved.png)

- A grid of bookmarked spaces with photo, name, type, prices and rating.
- The **bookmark** button removes a space; **See details** opens it.

### 9.10 Bookings & Spaces (`/analytics`)

A dashboard with two tabs.

**My bookings tab** (as a driver)

![Analytics, bookings](docs/screenshots/11-analytics-bookings.png)

- Stats: **Upcoming** count and **Spent this month**.
- A list of upcoming bookings, with a gate **Code** chip on each.

**My spaces listed tab** (as a host)

![Analytics, spaces](docs/screenshots/12-analytics-spaces.png)

- Stats: **Spaces listed** and **Earned this month**, with a % change against last month.
- **My spaces** list, with **Live** badges and an unfinished draft row with **Continue**.
- **See all on map** and **Continue listing** buttons.
- **Bookings on your spaces:**
  - **Filter menu** (funnel icon): All, Upcoming, Parked now, Completed, Cancelled.
  - Booking cards with info boxes such as **Driver**, **Vehicle**, **When**, **You earn**, each label and value on one line.
  - **10 per page**, with **page numbers** (1 2 3 …) and previous/next.
  - The page **fades smoothly** and the height animates on filter or page changes, so nothing jumps.

### 9.11 My spaces on the map (`/analytics/map`)

![My spaces map](docs/screenshots/13-my-spaces-map.png)

- **Back** and **Add a space** buttons.
- Cards for each of your spaces: photo, prices, tags, slot count, rating and **Live** status.
- A map with a **price pin** for each space, framed to fit all of them.
- Click a card or pin to open full details and fly to it.

### 9.12 Profile (`/profile`)

![Profile](docs/screenshots/14-profile.png)

- An avatar card with your initials and name.
- **Personal & contact details:** full name, mobile number and email.
- **Edit profile** button. Fields become editable and are checked before saving.

### 9.13 Rent out your space (`/rent-out`)

![Rent out](docs/screenshots/15-rent-out.png)

A **6-step wizard**, with a progress bar on top.

1. **Your space.** Type (society, basement, driveway, garage, office, plot, shop), number of slots, covered or not, features.
2. **Vehicle & EV.** The largest vehicle that fits (bike → van) and whether there is EV charging.
3. **Availability:**
   - always open, working hours, or custom hours per day
   - hourly/daily, monthly or both
   - blocked dates
4. **Pricing:**
   - **Suggested** prices (calculated, see section 10) or **manual** prices
   - **Smart pricing with AI:** prices from live spaces near your PIN code, with reasons
   - hourly, daily and monthly inputs
   - a **"You earn per day"** card after the 15% commission
   - cancellation policy: flexible, moderate or strict
5. **Location & photos:**
   - PIN code lookup (India Post and Nominatim) and address fields
   - **drag a pin on a map** to the exact spot
   - access method (guard, open, key, RFID) and entry instructions, with **Improve with AI**
   - a description, with **Improve with AI** / **Write it for me**
   - photos
6. **Review.** Check everything, confirm that you have permission to rent the space, then **publish**.

On every step:
- **Save for later** stores a draft on the server, so you can continue from the dashboard.
- **Go back** and **Continue** buttons move between steps, and each step is checked before you move on.

### 9.14 Mobile view

<p>
<img src="docs/screenshots/16-mobile-find-parking.png" width="280" alt="Find parking on mobile">
&nbsp;&nbsp;
<img src="docs/screenshots/17-mobile-my-bookings.png" width="280" alt="My bookings on mobile">
</p>

- On phones, the map sits above the results list.
- Cards shrink to fit, and wide rows of tags scroll inside the card.
- Buttons and tabs get smaller on very narrow screens.

## 10. AI and smart features

### AI features (Google Gemini, free tier)

SpareSpot has **four AI features**, two for drivers and two for hosts. They all run on **Google Gemini**, using its **free tier**.

#### Which AI and why it's free

| | |
| --- | --- |
| **AI provider** | Google Gemini API ([aistudio.google.com](https://aistudio.google.com/apikey)) |
| **Model** | `gemini-3.5-flash-lite` (can be changed with `GEMINI_MODEL` in `server/.env`) |
| **Cost** | **₹0.** The free tier needs only a Google account, no credit card. |
| **Free-tier limits** | Google limits requests per minute and per day. That is plenty for a demo or portfolio project. |
| **How it's called** | Plain `fetch` to Google's REST API from `server/src/services/ai.js`. No extra SDK is installed. |
| **Key** | `GEMINI_API_KEY` lives only on the server. The browser never sees it. |

> **Region note:** Google's free tier does not accept requests from some server locations. On Render, the Singapore region was refused (`400 FAILED_PRECONDITION`), and **US regions work**. See [section 13](#13-deployment-render).

#### How it works (every AI feature follows the same path)

```mermaid
sequenceDiagram
    participant U as Browser (React)
    participant S as SpareSpot server
    participant DB as MongoDB
    participant G as Google Gemini (free)

    U->>S: POST /api/ai/... (with login token)
    S->>S: Check login, check input (Zod), check the per-user limit (30 per 10 min)
    S->>DB: Load real data if needed (nearby prices, the driver's bookings)
    S->>G: Instructions + data + the JSON shape the answer must have
    G-->>S: Answer as JSON
    S->>S: Check the JSON against the Zod schema, then clean it with my own rules
    S-->>U: Safe, checked result
```

1. **One gateway.** `server/src/services/ai.js` (`askAI()`) is the only file that talks to Gemini. Each feature passes a **Zod schema**. It is turned into a JSON Schema, so Gemini must answer in exactly that shape.
2. **Check the answer.** The JSON is parsed and checked against the same schema. A wrong shape is never used.
3. **Fix the answer with rules.** Each feature then runs its own cleaning function. For example, `cleanSearch` fixes times in the past, and `cleanPrices` keeps prices sensible.
4. **Friendly errors.** If Google is busy (`500`/`503`), the server **retries up to 3 times**. Any other failure becomes a short message with Google's error code, such as *"The AI could not answer right now (error 503 UNAVAILABLE)"*. That makes problems easy to diagnose without reading server logs.

#### 1. Search with AI (drivers)

<p>
<img src="docs/screenshots/18-ai-search-dialog.png" width="49%" alt="Search with AI dialog">
<img src="docs/screenshots/19-ai-search-results.png" width="49%" alt="AI search results with filter chips">
</p>

**What it does:** on Home, **Search with AI** opens a box where drivers type, or speak, what they need in their own words. Example: *"Parking with EV charging near Cyber Hub tomorrow 10am to 2pm"*.

**How it works:**
1. The browser sends the sentence and the driver's local time to `POST /api/ai/parse-search`.
2. Gemini returns a place, a time window (hourly) or a start date and length (monthly), and filters: vehicle, maximum price, covered, EV charging and CCTV.
3. `cleanSearch()` makes it safe. A start in the past moves to the next half hour, the end must come after the start, a stay is at most 30 days, and nonsense prices are dropped.
4. The results page opens with an **"AI search: …"** bar and the filters as chips. **Clear filters** removes them.

**Code:** `server/src/services/aiSearch.js`, `client/src/components/AiSearchDialog.jsx`, `client/src/pages/FindParking.jsx` (`AiFilterBar`)

#### 2. Smart pricing (hosts)

![Smart pricing with AI](docs/screenshots/20-ai-pricing.png)

**What it does:** in *Rent out your space → Pricing*, **Get AI price** suggests hourly, daily and monthly prices based on real spaces nearby.

**How it works:**
1. The server finds live listings in the same **PIN code and district** in MongoDB and works out the **median prices**.
2. It sends those real numbers and the new space's details (type, vehicle size, covered, EV, CCTV) to Gemini.
3. Gemini returns prices, a headline, 2–4 reasons and a confidence level.
4. `cleanPrices()` keeps every price within **0.4×–2.5×** of the rule-of-thumb price and makes sure **hourly ≤ daily ≤ monthly**.
5. The card shows the prices next to the **area's typical prices**. **Use these prices** fills them in, and the host can still edit them.

**Code:** `server/src/services/aiPricing.js`, `client/src/pages/rent-out/steps/StepPricing.jsx` (`AiPricing`)

#### 3. Listing writer: "Improve with AI" (hosts)

![AI listing writer](docs/screenshots/21-ai-listing-writer.png)

**What it does:** in *Rent out your space → Location*, it rewrites the host's rough notes into one clear, friendly paragraph. It works for two boxes: the public **description** and the private **entry instructions** (shown to drivers only after booking).

**How it works:**
1. The host writes in their own words, then clicks **Improve with AI**. With an empty box, **Write it for me** drafts one from the listing details instead.
2. Gemini rewrites the text **without adding facts**. Gate, floor and slot numbers stay exactly the same.
3. The suggestion shows short notes on what improved. The host picks **Use this**, **Keep mine** or **Try again**.
4. The exact address is never sent to the AI, and private entry notes are never used in the public description.

**Code:** `server/src/services/aiDescription.js`, `client/src/pages/rent-out/steps/StepLocation.jsx` (`AiDescription`)

#### 4. Support chat assistant (drivers)

![AI support chat](docs/screenshots/22-ai-support-chat.png)

**What it does:** an **AI** chat button on every signed-in page. It answers questions like *"Can I cancel my next booking and get a refund?"* or *"Where's my gate code?"*. Drivers can type, or speak and listen to replies.

**How it works:**
1. The server loads **only the signed-in driver's own bookings**.
2. **My code works out the facts first:** refund or not, the free-cancellation deadline in IST, and the amounts. It uses the same `refundOnCancel` rule as the Cancel button.
3. Gemini only **explains** those facts in plain words, and can add a button to the right page, such as *Open My bookings*.
4. It **can't change anything**, and it never sees other users' data.

**Code:** `server/src/services/aiSupport.js`, `client/src/components/SupportChat.jsx`

#### How it is kept reliable and safe

- **Structured output.** Gemini must answer in a fixed JSON shape (a Zod schema), so there is no free text to parse.
- **Never trust the AI blindly.** Every answer is checked and cleaned by my own code: `cleanSearch`, `cleanPrices`, length limits and booking facts. These are covered by **28 unit tests** in `server/test/ai.test.js`.
- **Real data, not guesses.** Pricing uses real prices from MongoDB, and the assistant gets refund results already worked out by code.
- **Privacy.** The assistant sees only the signed-in driver's bookings. The listing writer never sees the exact address.
- **Graceful fallback.** If the AI is down, the normal search form, rule-based suggested prices and the host's own text all still work.
- **Free-quota protection.** AI is login-only and limited to **30 requests per user every 10 minutes**. Busy errors are retried automatically.

### Rule-based smart features

The other "smart" parts are **rule-based logic** that I wrote myself. That makes them predictable, fast, free to run and easy to test.

| Feature | What it does | How it works |
| --- | --- | --- |
| **Suggested pricing** (`client/src/lib/pricing.js`) | Gives a new host a fair starting price. | Each space type has its own base hourly, daily and monthly price (for example, a garage is ₹30/hr, ₹200/day, ₹3,200/month). Each is multiplied by a vehicle-size factor (a bike space costs less, an SUV or van space costs more), × 1.1 if covered and × 1.15 if it has EV charging, then rounded to a neat number. |
| **Opening-hours engine** (`server/src/services/bookingRules.js`) | Shows only spaces that are open for the **whole** time you need, including overnight. | Splits your time into pieces at each midnight (in IST). Each piece must fit inside one opening window of that day and must not be on a blocked date. |
| **Double-booking prevention** | Two drivers can never get the same slot. | In a MongoDB transaction, it counts overlapping bookings and compares them with the number of slots before saving. |
| **Drive-time estimate** | Shows "8 min" on each card. | OSRM gives road distance and time for many spaces in one call. |
| **Automatic money split** | The host sees what they will earn. | Commission is 15% of the space price, the driver pays a ₹10 fee, and the host earns the rest. |
| **Refund rules** | Fair cancellation. | Flexible: free up to 1 hour before. Moderate: free up to 24 hours before. Strict: no refund. |
| **Ratings** | A trustworthy score. | The average of all reviews, and one review per booking (enforced by a unique index). |

**Where AI could be added next** (good to mention in an interview):

- **Demand-aware pricing.** Feed booking history and time-of-day demand into the smart-pricing prompt.
- **Demand forecasting.** Tell hosts which hours are likely to be busy.
- **Smart ranking.** Order results by what a driver is most likely to book (price, distance, rating, past choices).
- **Photo checks.** Automatically check that uploaded photos really show a parking space.
- **Fraud detection.** Flag unusual booking or cancellation patterns.

## 11. Important business rules

| Rule | Value |
| --- | --- |
| Shortest booking | 30 minutes |
| Driver booking fee | ₹10 per booking |
| Host commission | 15% of the space price |
| Timezone for opening hours | India Standard Time (IST) |
| OTP | 6 digits, valid for 5 minutes, at most 5 tries, stored hashed, shown on screen (no email yet) |
| AI requests | 30 per user every 10 minutes |
| Login token | JWT, valid for 30 days |
| Gate code | 4 digits, shown only to the driver who booked |
| Reviews | One per booking, 1–5 stars |

## 12. Getting started

### What you need

- **Node.js 20+** and npm.
- A **MongoDB Atlas** cluster (free tier is fine). Bookings use transactions, which need a replica set, and Atlas has one built in.

### 1. Clone and install

```bash
git clone <your-repo-url> SpareSpot
cd SpareSpot

cd server && npm install
cd ../client && npm install
```

### 2. Set up the server environment

```bash
cd server
cp .env.example .env
```

Fill in `server/.env`:

| Variable | Example | Meaning |
| --- | --- | --- |
| `PORT` | `5000` | Port for the API. |
| `MONGODB_URI` | `mongodb+srv://...` | Your Atlas connection string. |
| `MONGODB_DB` | `sparespot` | Database name. It is created automatically. |
| `JWT_SECRET` | *(long random string)* | Signs login tokens. Make one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Frontend URL allowed by CORS. |
| `GEMINI_API_KEY` | `AQ...` or `AIza...` | Free Google Gemini API key for the AI features. Get one at aistudio.google.com/apikey (no card needed). Optional: without it the app works and the AI buttons say AI isn't set up. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Optional. Which Gemini model to use. |

### 3. Add demo data (optional, recommended)

```bash
cd server
npm run seed:demo -- --mobile 98XXXXXXXX
```

This adds:

- **52 demo spaces across Delhi and Gurugram**, each with its own photos, prices, opening hours and reviews
- demo hosts and drivers
- bookings on both sides for the account with that mobile number, so every page has data to show

### 4. Run it

Open two terminals:

```bash
# Terminal 1: API on http://localhost:5000
cd server && npm run dev

# Terminal 2: website on http://localhost:5173
cd client && npm run dev
```

Open **http://localhost:5173**. You will see the welcome animation, then the login page.

> **Logging in:** no email provider is set up yet, so the API returns the 6-digit code as `devCode`, **in development and in production**. The login page shows it, and you can tap it to fill it in. This is fine for a demo, but anyone who knows a user's email could log in as them. Add real email delivery before real users sign up (see section 16).

### Other commands

| Where | Command | What it does |
| --- | --- | --- |
| `server` | `npm test` | Run the booking-rule tests. |
| `server` | `npm start` | Start the API without auto-reload. |
| `client` | `npm run build` | Production build into `client/dist`. |
| `client` | `npm run lint` | Lint the code (oxlint). |

## 13. Deployment (Render)

The whole app runs as **one free Web Service on [Render](https://render.com)**. Express serves both the API (`/api/...`) and the built React site (`client/dist`), so everything lives at one URL.

### Steps

1. **Push the code to GitHub.** `.env` is in `.gitignore`, so keys are never pushed.
2. **Let Render reach MongoDB Atlas.** In Atlas → **Network Access** → **Add IP Address** → **Allow Access from Anywhere** (`0.0.0.0/0`). Render's free plan has no fixed IP.
3. **Create the service.** In Render → **New +** → **Web Service** → choose the GitHub repo, then fill in:

| Field | Value |
| --- | --- |
| Region | **A US region (e.g. Virginia)**, not Singapore (the Gemini free tier refuses Singapore, see below) |
| Branch | `main` |
| Root Directory | *(leave empty)* |
| Runtime | Node |
| Build Command | `npm install --prefix server && npm install --include=dev --prefix client && npm run build --prefix client` |
| Start Command | `npm start --prefix server` |
| Instance Type | Free |
| Health Check Path | `/api/health` |

4. **Add environment variables** (Environment → *Add from .env* works too):

| Key | Value |
| --- | --- |
| `MONGODB_URI` | Atlas connection string |
| `MONGODB_DB` | `sparespot` |
| `JWT_SECRET` | long random string |
| `GEMINI_API_KEY` | free Gemini key |
| `NODE_VERSION` | `24` (Render only, not needed locally) |

Don't set `PORT`, because Render sets it.

5. **Deploy** and wait about 3–5 minutes. The logs should end with `Connected to MongoDB database "sparespot"` and `SpareSpot API on ...`.
6. **Check it:** `/api/health` should say `"db":"connected"`. Then log in, try **Search with AI**, and refresh on an inner page such as `/search`, which should still load.

Every `git push` to `main` redeploys the site automatically.

### Problems I hit, and the fixes

| What I saw | Cause | Fix |
| --- | --- | --- |
| Build failed: `Could not read package.json ... /clientyarn/package.json` | Render's box was pre-filled with `yarn`, and it got stuck onto the end of the build command. | Paste the exact build command again. |
| *"Login codes can't be sent yet"* | Render runs with `NODE_ENV=production`, and production refused to show the code. | The code is now shown on screen in production too (until email is added). |
| *"The AI could not answer right now (error 400 FAILED_PRECONDITION)"* | Google's free tier refused requests from Render's **Singapore** region. | Recreate the service in a **US region**. A region can't be changed after creation. |
| `gemini-2.5-flash is no longer available to new users` | Old model name. | Default model changed to `gemini-3.5-flash-lite`. |
| *"SpareSpot is briefly unavailable"* hid the real error | The client turned every 502–504 into one generic message. | The client now shows the server's own message when there is one. |

> **Free plan note:** the service sleeps after 15 minutes without visitors. The next visit wakes it in about 30–60 seconds, so open the site a minute before a demo.

## 14. Project structure

```
SpareSpot/
├── client/                     # React frontend
│   ├── public/demo-photos/     # Photos for demo spaces
│   └── src/
│       ├── pages/              # One file per page (Welcome, Login, FindParking, ...)
│       ├── components/         # Reusable UI (cards, maps, Pagination, SmoothHeight, ...)
│       │   └── welcome/        # 3D parking scene
│       ├── lib/                # API calls, pricing, opening hours, map helpers
│       ├── App.jsx             # Routes
│       └── index.css           # Tailwind theme and animations
├── server/                     # Express backend
│   ├── src/
│   │   ├── routes/             # auth, users, spots, listings, bookings, ai
│   │   ├── services/           # Business logic (bookingRules, bookings, reviews, auth)
│   │   │                       # + AI: ai (Gemini gateway), aiSearch, aiPricing, aiDescription, aiSupport
│   │   ├── models/             # Mongoose schemas
│   │   ├── middleware/         # JWT auth
│   │   ├── app.js              # Express app setup (also serves client/dist in production)
│   │   └── index.js            # Connect to MongoDB and start the server
│   ├── scripts/seedDemo.js     # Demo data
│   └── test/                   # node:test tests (booking rules + AI checks)
└── docs/screenshots/           # Images used in this README
```

## 15. Testing

```bash
cd server && npm test
```

There are **50 tests** in all.

`server/test/bookingRules.test.js` has **22 tests** for the most important logic:

- overlap detection, including back-to-back bookings that are allowed
- IST time conversion
- bookings that must fit inside opening hours, closed days and blocked dates
- **overnight bookings** across midnight, and a different window for each day
- reversed, too-short and invalid time ranges
- pricing: charged per started hour, monthly rate × months, and the commission split
- the 4-digit gate code

`server/test/ai.test.js` has **28 tests** that check the AI answers are cleaned correctly:

- `cleanSearch`: times in the past, missing end times, a 30-day cap, bad prices, monthly searches
- `cleanPrices`: rounding, only the booking types offered, the 0.4×–2.5× range, hourly ≤ daily ≤ monthly
- `marketStats` (median prices), the listing writer's length limit, and the support assistant's refund rules

I also tested the UI with headless Chrome (Puppeteer). The tests opened every page at phone widths (320 px and 375 px) and confirmed that nothing was wider than the screen.

## 16. Known limits and what's next

| Now | Next |
| --- | --- |
| Payments run in **test mode**. | Connect **Razorpay** (the `Payment` model already has a `razorpayOrderId` field) and pay hosts out automatically. |
| The login code is **shown on screen** (no email yet). | Send it by email. On Render's free plan SMTP is blocked, so use an HTTP email API such as **Brevo** (free, 300 emails/day) or Resend. |
| AI runs on Gemini's **free tier** (rate limits, some regions refused). | Add a backup model for busy times, or move to a paid tier for real traffic. |
| Render's free plan **sleeps** after 15 minutes idle (first visit takes ~30–60 s). | A paid instance, or a scheduled ping, keeps it awake. |
| New spaces are approved automatically. | An **admin panel** to verify hosts (KYC) and approve listings. |
| Gate code is checked by the guard by eye. | QR code check-in and check-out. |
| AI pricing uses current listing prices only. | Add booking history and demand by time of day to the smart-pricing data (see section 10). |
| Web only. | Push notifications and a mobile app (PWA). |

---

## 17. Interview guide: how to explain this project

### 30-second pitch

> "SpareSpot is a parking marketplace, like Airbnb for parking. In cities like Delhi, drivers waste time looking for parking while many driveways and society slots sit empty. I built a full-stack app where hosts list their space with opening hours and prices, and drivers search on a map, see only spaces open for their whole time, book and pay, and get a gate code. It's React and Tailwind on the front, Node, Express and MongoDB on the back. The trickiest parts were the opening-hours logic for overnight bookings and making sure two people can't book the same slot, which I solved with a MongoDB transaction."

### 2-minute walkthrough (follow the screens)

1. **Welcome → Login.** "The first visit shows a short animation, then a smooth move to login. Login is passwordless: email plus a one-time code, and I store only a hash of the code."
2. **Home → Search.** "You pick a place and a time. The search returns spaces within 5 km using MongoDB's geo index, then keeps only those open for every minute of that time."
3. **Map.** "Pins show prices. Drive times come from the free OSRM routing API, all in one call."
4. **Space page → Checkout.** "Clear price breakdown. Booking happens in a transaction, so there are no double bookings."
5. **My bookings.** "A gate code, the address and directions, plus cancellation with automatic refund rules."
6. **Host side.** "A 6-step rent-out wizard with suggested prices and saved drafts, and a dashboard of earnings and bookings with filters and pagination."

### Hard problems I solved (say these with confidence)

1. **Overnight and multi-day availability.**
   - *Problem:* a space open 18:00–23:59 and 00:00–09:00 should accept a booking from 10 PM to 8 AM. A simple "start and end are inside today's hours" check gets this wrong.
   - *Solution:* I split the booking at each midnight (in IST) and check that every piece fits a window of its own day, including blocked dates.
   - *Proof:* 22 unit tests.
2. **Race conditions and double booking.**
   - *Problem:* two drivers clicking "Pay" at the same moment.
   - *Solution:* the overlap check and the insert run inside one **MongoDB transaction**. If the slot fills up, the second one fails cleanly.
3. **Search that respects time, not just location.**
   - *Solution:* a geo query first (fast, using the index), then the opening-hours filter on the smaller set. The same rule runs on the client for instant feedback, and the server has the final say.
4. **Zero-cost maps.**
   - *Problem:* Google Maps APIs cost money and need keys.
   - *Solution:* I used MapLibre with OpenFreeMap, Esri, Photon, Nominatim, India Post and OSRM, all free and open.
5. **Smooth UX on all screens.**
   - The page fades and the height animates on filter and page changes.
   - The welcome-to-login move uses view transitions.
   - Every page was tested at 320 px width.
   - Reduced motion is respected.

### Likely interview questions, with short answers

**Q: Why MongoDB and not SQL?**
Spaces have nested, flexible data like opening hours, features and photos. MongoDB also has a built-in **geo index** for "near me" search and supports **transactions** for safe booking. The relations are simple, so references with `ObjectId` work well.

**Q: How does login work? Is it secure?**
1. The user enters their email, and the server creates a random 6-digit code. For this demo the code is shown on screen. In a real launch it would be emailed.
2. Only an **HMAC-SHA256 hash** of the code is stored. It expires in 5 minutes (a TTL index deletes it) and allows at most 5 tries.
3. On success the server signs a **JWT**, which the client sends as a Bearer token on each request.
4. The auth middleware checks it on protected routes.

**Q: How do you stop double booking?**
The overlap count and the insert run in one MongoDB transaction. If the active overlapping bookings are already equal to the number of slots, the booking is refused. Because it's a transaction, there is no gap between "check" and "save".

**Q: How do you handle time zones?**
All dates are stored in UTC. Opening hours are in IST, so the rules convert using a fixed +5:30 offset (India has no daylight saving), and split at IST midnight.

**Q: How is the price calculated?**
- Hourly bookings are charged per started hour × the hourly rate.
- Monthly bookings are the monthly rate × the number of months.
- Add a ₹10 booking fee for the driver.
- The host gets the price minus 15% commission.
- Suggested prices for new hosts come from a rule-based formula (type, size, covered, EV).

**Q: Did you use AI?**
Yes, in four places where it really helps, using Google Gemini (free tier) through my own server. **Natural-language search** turns "covered parking near Saket tomorrow 6–9pm under ₹80" into a place, times and filters. **Smart pricing** compares live listings near a new host's PIN code and suggests prices with reasons. The **description writer** turns a host's rough notes into a friendly listing without adding facts, and the **support assistant** answers questions like "Can I cancel?" from the driver's own bookings, with refunds worked out by my code, not the AI. The AI must answer in a fixed JSON shape, and my code checks every answer (no times in the past, prices within a sensible range) before using it. Anything that must be exact, like availability, double-booking and money, stays rule-based and tested.

**Q: How would you scale it?**
- Keep the API stateless with JWT, so it can run on many servers behind a load balancer.
- Use MongoDB indexes (geo, `driverId`, `spotId`) and Atlas scaling.
- Cache popular searches in Redis.
- Move routing calls to my own OSRM server.
- Add a queue for emails and payouts.

**Q: What would you improve?**
Real payments with Razorpay, an admin and KYC flow, QR check-in, notifications, more automated tests (API and end-to-end), and demand data for AI pricing.

**Q: What was the hardest bug?**
Overnight bookings. My first version checked only the start day, so a 10 PM to 8 AM booking failed. I rewrote it to split at midnight and added tests for every edge case.

### Numbers to remember

- **8** MongoDB collections and **27** API endpoints (including **4** AI endpoints).
- **13** pages, including the welcome page.
- **52** demo spaces across Delhi and Gurugram, each with its own photos.
- **50** unit tests: **22** on booking rules and **28** on AI answer checks.
- **4** AI features on Google Gemini's free tier.
- **8** free external services, with **0** paid API keys.
- 15% commission, ₹10 fee, 30-minute shortest booking.

---

<div align="center">

Made with care by **Karan Roshan**

</div>
