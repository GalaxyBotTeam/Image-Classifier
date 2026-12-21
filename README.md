<img alt="GalaxyBot" src="https://cdn.galaxybot.app/brand/v3/logo/logo_light.png" width="50%"/>

# GalaxyBot Image Classification

This project is a TypeScript application that uses the OpenAI Moderation API for image classification. It's designed to detect and handle NSFW (Not Safe For Work) images uploaded to an S3 bucket.

## Getting Started

These instructions will get you a copy of the project up and running on your local machine for development and testing purposes.

### Prerequisites

- Node.js or Bun
- npm (or Bun)
- TypeScript

### Installing

1. Clone the repository
```bash
git clone https://github.com/GalaxyBotTeam/Image-Classifier.git
```

2. Navigate to the project directory
```bash
cd your-project-directory
```

3. Install the dependencies
```bash
npm install
# OR using Bun
bun install
```

## Usage

This project consists of two main components:

1. `ImageClassificationHandler.ts`: This handles the image classification process. It fetches an image from an S3 bucket, converts it into a TensorFlow tensor, classifies the image using the NSFW.js model, and validates the classification results.

### Configuration
The application needs a configuration file to run. Create a `config.json` file in the root directory of the project with the following content:
The content for the `config.json` is defined in the `config-example.json` file.

Images are read from any S3-compatible object storage (e.g. AWS S3, MinIO, Cloudflare R2). Configure it in the `s3` section of `config.json`; `region` is optional and defaults to `eu-central-1`.

### Building and Running the application

#### Using npm
Build the TypeScript files:
```bash
npm run build
```

Start the application:
```bash
npm start
```

Development mode (with auto-reloading):
```bash
npm run dev
```

#### Using Bun
Build the TypeScript files:
```bash
bun run build
```

Start the application:
```bash
bun start
```

Development mode (with auto-reloading):
```bash
bun run dev
```

### API documentation
Set `"docs": true` in the `webServer` section of `config.json` to serve the API documentation:

- `/docs`: interactive API reference ([Scalar](https://scalar.com), loaded from the jsDelivr CDN)
- `/openapi.json`: OpenAPI 3.1 document, generated from the zod schemas

The docs are disabled by default and are not restricted by the host check.

### Classifying an image
The application provides a Webserver that listens for POST requests on the `/api/v1/classifyImage` endpoint. To classify an image, send a POST request to the `/api/v1/classifyImage` endpoint with the following payload:

#### Request
```json
{
  "key": "your-s3-key", //The key of the image in the S3 bucket. The bucket is defined in the config file
  "deleteByClassification": false, //Boolean, should the image be deleted automatically if NSFW has been detected?
  "metaData": {
    "userID": "123456789012345678", //User ID (Discord snowflake) for the Discord log
    "guildID": "876543210987654321" //Guild ID (Discord snowflake) for the Discord log
  }
}
```

The body is validated with [zod](https://zod.dev). An invalid body returns `400 Bad Request` with the failing fields in `data.issues`:
```json
{
  "status": 400,
  "message": "Bad Request",
  "data": {
    "error": "Invalid Parameters",
    "issues": [{"path": "deleteByClassification", "message": "Invalid input: expected boolean, received string"}]
  }
}
```
#### Response:
Returns a JSON object with the classification results. The `flagged` field indicates the classification result. The `categories` and the `scores` field contains the classification probabilities for each category.
In this example, the image is classified as `sexual` with a probability of `0.9849382780471674`.
DeleteImage is true if the image has been deleted from the S3 bucket.
```json
{
 "flagged": true,
 "categories": {
  "harassment": false,
  "harassment/threatening": false,
  "sexual": true,
  "hate": false,
  "hate/threatening": false,
  "illicit": false,
  "illicit/violent": false,
  "self-harm/intent": false,
  "self-harm/instructions": false,
  "self-harm": false,
  "sexual/minors": false,
  "violence": false,
  "violence/graphic": false
 },
 "scores": {
  "harassment": 0,
  "harassment/threatening": 0,
  "sexual": 0.9849382780471674,
  "hate": 0,
  "hate/threatening": 0,
  "illicit": 0,
  "illicit/violent": 0,
  "self-harm/intent": 0.0002785803623326577,
  "self-harm/instructions": 0.0002318797868593433,
  "self-harm": 0.004690984132226771,
  "sexual/minors": 0,
  "violence": 0.12459626487974881,
  "violence/graphic": 0.002384378805524485
 },
 "deletedImage": true
}
```

## License

This project is licensed under the MIT License - see the `LICENSE.md` file for details.
