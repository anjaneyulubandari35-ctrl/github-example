# Home Design Floor Plan Generator

A web application for generating floor plans with construction estimates and user data collection.

## Features

- Generate floor plans based on dimensions
- View SVG blueprints
- Get construction cost and time estimates
- Collect user contact information
- Store data locally in JSON file

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the server:
   ```bash
   npm start
   # or
   node server.js
   ```

3. Open the application:
   - **Recommended**: Open `http://localhost:4000` in your browser (served by the server)
   - **Alternative**: Open `index.html` directly in browser (may have CORS issues)

## API Endpoints

- `GET /api/health` - Health check
- `POST /api/plans/generate` - Generate floor plans
- `POST /api/blueprint` - Generate SVG blueprint
- `POST /api/predict-image` - Get placeholder image
- `POST /api/estimate` - Get construction estimate
- `POST /api/save-user` - Save user details

## Data Storage

User data is stored in `users.json` file in the project directory.

## Usage Flow

1. Enter plot dimensions and units
2. Generate and select a floor plan
3. View blueprint and interior render
4. Review construction estimate
5. Approve estimate and fill contact form
6. Data is saved locally