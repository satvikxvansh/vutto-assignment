# Used Bike Price Estimator

A web app for a Vutto evaluator. Enter what you see when inspecting a bike, and it answers two questions:

1. **What can this bike sell for?**
2. **What is the most Vutto should pay for it?**

Every rupee between the price of a new bike and the final offer is shown as a line with a reason.

## Live demo

**https://vutto-price-estimator.vercel.app**

Choose **Use the demo account** to log in, or enter email `evaluator@example.com` and password `vutto-demo`.

**To see it in 30 seconds**, use the example buttons at the top of the form. There is one for each kind of result:

| Example | What it shows |
|---|---|
| Normal quote | Both prices, with every step explained |
| Doubtful km | A 2019 Activa with only 4,000 km: priced, but with an odometer warning, a wider range and nothing added for low km |
| Manual review | A 2014 Pulsar that has had a major accident and is close to Delhi's age limit: the price is only a guide, and a person must decide |

The server is on free hosting that sleeps when idle, so the first login can take up to a minute. The app tells you when this is happening.

![Price for a 2023 Splendor Plus, with the breakdown of both prices](docs/screenshot.png)

**Contents:** [Live demo](#live-demo) · [Features](#features) · [Run it locally](#run-it-locally) · [How pricing works](#how-pricing-works) · [Validation and edge cases](#validation-and-edge-cases) · [API](#api) · [Assumptions](#assumptions) · [Trade-offs](#trade-offs) · [Code guide](#code-guide)

## Features

- **Two prices, each with a likely range:** a selling price and a maximum buying price.
- **Full breakdown:** each factor shows its amount, its reason and a bar. The lines always add up exactly to the price.
- **Three outcomes:** impossible details are rejected, suspicious ones are priced with a warning, and risky bikes are sent for manual review.
- **Example bikes and one-click demo login**, so you can try it without filling in the form.
- **No preset answers:** every detail must be chosen, so a skipped question can't raise the offer unnoticed.
- **Outdated price notice:** if you change the form after getting a price, the app says that the price no longer matches.
- **20 popular models and 66 variants** from Hero, Honda, TVS, Bajaj, Royal Enfield, Suzuki and Yamaha.
- **Works on phones and desktops**, and by keyboard.

## Run it locally

You need [Node.js](https://nodejs.org) 22.12 or newer. There is no database to set up.

**1. Start the server**

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

**2. Start the app in a second terminal**

```bash
cd client
npm install
npm run dev
```

**3.** Open http://localhost:5173 and log in with the demo account.

**Run the tests** (58 tests)

```bash
cd server
npm test
```

> On Windows, if the tests stop with `reading 'config'`, open the folder with a capital drive letter (`C:\`, not `c:\`).

## How pricing works

### The main idea

**What buyers care about changes the selling price. What Vutto pays for reduces the buying price.**

A worn tyre is a good example. Vutto replaces it before selling, so the buyer never sees it and the selling price stays the same. Vutto still pays for the tyre, so the offer to the owner goes down.

### Pricing factors

| Factor | Affects | Why it matters |
|---|---|---|
| **From the assignment** | | |
| Make, model, variant | Selling price | Sets the price of the same bike new, which is the starting point |
| Registration year (age) | Selling price | The biggest cause of value loss |
| Km driven | Selling price | Compared with what is normal for the bike's age, not judged alone |
| Number of owners | Selling price | More owners make the bike's history harder to trust |
| **My additions** | | |
| Accident history | Selling price | Buyers pay less even after a repair |
| Service history | Selling price | Shows how well the engine was looked after |
| Demand for the model | Selling price | Some models, such as Royal Enfields, hold their value much better |
| Condition of engine, tyres, brakes and body | Buying price | Each part has its own repair cost |
| Insurance | Buying price | An expired policy must be renewed before sale |
| Registration state | Buying price | Bikes from outside Delhi NCR need re-registration |

### Step 1: selling price

Start with today's on-road price of the same bike new, then multiply by each factor:

| Factor | Rule |
|---|---|
| Age | × 0.82 once the bike is used, then × 0.92 for each year |
| Km driven | 2.5% up or down for every 10,000 km below or above normal, between +5% and −20%. Normal is 10,000 km a year for commuter bikes and scooters, and 7,000 for premium bikes |
| Owners | 1st × 1, 2nd × 0.95, 3rd × 0.88, 4 or more × 0.80 |
| Accident | None × 1, minor × 0.95, major × 0.80 |
| Service history | Full × 1.02, partial × 1, none × 0.97 |
| Model demand | × 0.94 to × 1.19, based on Vutto's listings |

The result can't be more than **90% of the new price**, because most buyers would then choose a new bike. It is rounded to ₹500, as on Vutto's site.

### Step 2: buying price

Start with the selling price and subtract what Vutto spends, earns and pays in tax:

| Cost | Commuter | Premium |
|---|---|---|
| Standard service and detailing | ₹1,500 | ₹2,500 |
| Engine repair (fair / poor) | ₹1,500 / ₹5,000 | ₹3,000 / ₹10,000 |
| Tyres (fair / poor) | ₹1,200 / ₹2,500 | ₹2,500 / ₹5,500 |
| Brakes (fair / poor) | ₹400 / ₹1,000 | ₹800 / ₹2,000 |
| Body (fair / poor) | ₹1,500 / ₹3,500 | ₹3,000 / ₹7,000 |
| Six-month warranty and free services | ₹1,500 | ₹2,500 |
| New insurance, if expired | ₹850 | ₹1,600 |
| Re-registration, if from outside Delhi NCR | ₹4,000 | ₹9,000 |
| Target profit | 10% of the selling price, at least ₹5,000 | Same |
| GST | 18% of costs plus profit | Same |

GST is charged on the margin because [that is how used vehicle dealers are taxed](https://www.taxmann.com/post/blog/18-gst-shall-be-levied-on-margin-of-sale-of-all-old-and-used-vehicles-notification/), not on the full price. The offer is rounded down to ₹500 and never goes below zero.

### Worked example

A 2023 Hero Splendor Plus Standard with 20,885 km, one owner, partial service records and everything in good condition, priced in 2027:

| Selling price | |
|---|---:|
| Price of a new one today | ₹92,518 |
| Age: 4 years | −₹38,169 |
| Distance: 14,115 km less than normal | +₹1,918 |
| Demand for this model | −₹1,125 |
| Rounding | −₹142 |
| **Sell for** | **₹55,000** |

| Buying price | |
|---|---:|
| Selling price | ₹55,000 |
| Standard service and detailing | −₹1,500 |
| Warranty and free services | −₹1,500 |
| Target profit | −₹5,500 |
| GST on margin | −₹1,530 |
| Rounding down | −₹470 |
| **Buy for up to** | **₹44,500** |

Age is counted in calendar years, so prices step down every 1 January. Priced in 2026, the same bike sells for ₹58,500. Vutto listed a 2023 Splendor Plus with the same km for ₹59,000.

### Likely range

The range starts at 8% either side. It widens by 1 point for each year of age past 5 and 2 points for each warning, up to 15%, because the estimate is less certain for older or unusual bikes.

### How I checked the numbers

I collected 37 public asking prices from [Vutto's Delhi NCR page](https://vutto.in/used-bikes-in-delhi-ncr/) on 30 December 2026. 27 of them match a model in the app. I used them to set the age, km and model demand rules.

**The typical (median) error is 5.2%.** To keep this fair, each listing was priced using a demand factor worked out without that listing. The age and km rules were set using all 27, so the error on new listings could be a little higher.

## Validation and edge cases

| Response | When |
|---|---|
| **Rejected**, with a message beside each field | A detail is missing, the year is in the future or before the model was launched, or km is negative, not a whole number or over 2,00,000 |
| **Priced with a warning** and a wider range | Km is unusually low (possible odometer tampering) or high (possible commercial use), there are too many owners for the bike's age, or the bike is probably BS-III |
| **Sent for manual review**, with the price as a guide only | Major accident, engine in poor condition, a bike 12 or more years old that is probably BS-III, or costs that take up most of the selling price |

A few cases that are easy to miss:

- **Doubtful low km never raises the price.** Otherwise, tampering with the odometer would be rewarded.
- **Old bikes in Delhi NCR carry a legal risk.** Under a [Supreme Court order from December 2025](https://www.livelaw.in/top-stories/supreme-court-allows-ban-of-10-year-old-diesel-15-year-old-petrol-vehicles-below-bs-iv-in-delhi-ncr-513646), petrol vehicles over 15 years old and below BS-IV can face action. The next owner of a 12-year-old bike gets three years or less.
- **The year follows India time.** Servers usually run on UTC, which would price bikes a year too young for the first 5.5 hours of 1 January.
- **The app handles server problems:** a sleeping server, a lost connection and an expired login each get a clear message.

## API

All addresses start with `/api/v1`.

| Method and path | Login | Purpose |
|---|---|---|
| `GET /health` | No | Checks that the server is running |
| `POST /auth/login` | No | Takes `email` and `password`, returns a token that lasts 8 hours |
| `GET /catalog` | Yes | Bikes to choose from, and the limits for year and km |
| `POST /estimates` | Yes | Takes the bike's details, returns both prices and the breakdown |

Send the token as `Authorization: Bearer <token>`.

**Request** to `POST /api/v1/estimates`

```json
{
  "variantId": "hero-splendor-plus-standard",
  "registrationYear": 2023,
  "kmDriven": 20885,
  "owners": 1,
  "registeredIn": "delhi_ncr",
  "accident": "none",
  "serviceHistory": "partial",
  "insuranceValid": true,
  "condition": { "engine": "good", "tyres": "good", "brakes": "good", "body": "good" }
}
```

| Field | Allowed values |
|---|---|
| `owners` | `1` to `4`, where `4` means 4 or more |
| `registeredIn` | `delhi_ncr`, `other_state` |
| `accident` | `none`, `minor`, `major` |
| `serviceHistory` | `full`, `partial`, `none` |
| each `condition` | `good`, `fair`, `poor` |

**Response** (shortened)

```json
{
  "status": "quote",
  "sellingPrice": { "value": 55000, "low": 50500, "high": 59500 },
  "buyingPrice": { "value": 44500, "low": 41000, "high": 48500 },
  "rangePercent": 8,
  "breakdown": {
    "market": [
      {
        "id": "age",
        "label": "Age: 4 years",
        "amount": -38169,
        "detail": "A bike loses 18% once it is used, then 8% each year."
      }
    ],
    "costs": []
  },
  "warnings": [],
  "reviewReasons": [],
  "pricingVersion": "2026.12"
}
```

`status` is `quote` or `manual_review`. `pricingVersion` shows which set of rates produced the price.

**Errors** always have the same shape, and all field problems found are returned together:

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Some details need fixing.",
    "fields": { "kmDriven": "Enter a whole number from 0 to 2,00,000." }
  }
}
```

| Status | Meaning |
|---|---|
| 400 | Invalid details or broken JSON |
| 401 | Wrong login, or a missing or expired token |
| 404 | Unknown address |
| 413 | Request too large |
| 500 | Unexpected error, with no internal details shown |

## Assumptions

- **User:** a Vutto evaluator, so the app shows costs and profit. A bike owner would see only the offer.
- **Market:** Delhi NCR, petrol bikes and scooters only. EVs are left out because battery health needs its own model.
- **New bike prices:** Delhi prices from BikeDekho, December 2026: ex-showroom, registration and insurance. I left out dealer accessory kits, because they aren't part of the bike's value.
- **Older variants:** a discontinued variant is priced as the closest one sold today.
- **Based on Vutto's listings:** the age, km and model demand rules. These are asking prices, not final sale prices, and none are for bikes over 8 years old.
- **My own estimates:** the owner, accident and service factors, the 90% limit, all repair and other costs, the profit target and the km that count as normal. Vutto should replace these with its own numbers.
- **Models without a listing:** six models have no demand adjustment. The Classic 350 also had none, so it uses the factor of the similar Hunter 350.
- **Launch years:** these come from general knowledge and are only used to reject impossible registration years.

## Trade-offs

| Decision | Why | What it costs |
|---|---|---|
| Fixed rules, not machine learning | 27 listings are far too few to train a model, and an evaluator must be able to explain the offer to an owner | It can't discover patterns by itself |
| Bike data and rates in files, no database | Simple to run and review, and Git records every price change | No saved quotes, and changing a rate needs a deployment |
| Prices calculated only on the server | One place for the rules, and nobody can change them in the browser | Each price needs a request |
| Separate React app and Express API | Another app could use the same API | Two deployments, not one |
| One demo login | Enough to protect a demo | No user accounts, roles or limit on login attempts |
| Tests cover the pricing and API | That is where a mistake costs money | I checked the screens in a real browser, but there are no automated tests for them |

**What I would do next:** replace my estimates with Vutto's real repair costs and sale prices, save each quote beside the final sale price to measure accuracy, and add photos to support the condition ratings.

## Code guide

**Stack:** React, TypeScript and Vite for the app. Node, Express, TypeScript and zod for the server.

```
client/src/
  EstimatorPage.tsx     main page
  BikeForm.tsx          the form
  EstimateResult.tsx    prices, warnings and review reasons
  Breakdown.tsx         the line-by-line explanation
  examples.ts           the three example bikes
  api.ts                all calls to the server
server/src/
  pricing/rules.ts      every rate and cost, each marked as based on listings or assumed
  pricing/engine.ts     the calculation
  pricing/checks.ts     warnings and manual review
  schema.ts             validation
  app.ts                API routes
  data/                 bike prices and the Vutto listings
server/tests/           pricing, accuracy and API tests
```

To change a price rule, edit `rules.ts`. To add a bike, edit `data/catalog.json`.

### Deployment

| | Server on Render | App on Vercel |
|---|---|---|
| Root directory | `server` | `client` |
| Build command | `npm ci --include=dev && npm run build` | Default for Vite |
| Start command | `npm start` | None |
| Environment variables | `JWT_SECRET` (long random value), `DEMO_EMAIL`, `DEMO_PASSWORD`, `CLIENT_ORIGIN` (the Vercel address) | `VITE_API_URL` (the Render address) |

Neither address should end with a slash. `VITE_API_URL` is read when the app is built, so redeploy after changing it.

### Use of AI

I built this with help from Claude Code, which I used for research, writing code and testing. The scope, users, pricing approach, factors and stack were my decisions.
