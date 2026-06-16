# Creator Cards API

A REST API microservice for creator profile cards with shareable links and rate cards.

Built for the Resilience 17 Venture Studio backend engineering assessment.

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/creator-cards` | Create a new creator card |
| GET | `/creator-cards/:slug` | Retrieve a card by slug |
| DELETE | `/creator-cards/:slug` | Delete a card by slug |

## Stack

- **Runtime**: Node.js + Express (via R17 template framework)
- **Database**: MongoDB (Atlas)
- **Deployment**: Render

## Local Setup

1. Clone the repo
2. Copy `.env.example` to `.env` and set values:
   ```
   PORT=3000
   MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/creator-cards
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the server:
   ```bash
   node bootstrap.js
   ```

## Custom Error Codes

| Code | HTTP | Description |
|------|------|-------------|
| `SL02` | 400 | Slug already taken |
| `AC01` | 400 | access_code required for private cards |
| `AC05` | 400 | access_code not allowed on public cards |
| `NF01` | 404 | Card not found |
| `NF02` | 404 | Card exists but is a draft |
| `AC03` | 403 | Private card - access_code query param required |
| `AC04` | 403 | Invalid access_code |
