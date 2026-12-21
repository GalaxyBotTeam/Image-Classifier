import {z} from "zod";
import {version} from "../../package.json";
// Imported for their side effect: registering the schemas (via .meta({id})) in z.globalRegistry
import "../Schemas/ClassifyImageSchema";

const ref = (id: string) => ({$ref: `#/components/schemas/${id}`});
const json = (schema: object, description: string) => ({description, content: {"application/json": {schema}}});

// All schemas with an id, converted to JSON Schema (OpenAPI 3.1 uses JSON Schema 2020-12)
// io: "input" because unknown keys are stripped by zod, not rejected (no additionalProperties: false)
const jsonSchemas = z.toJSONSchema(z.globalRegistry, {uri: (id) => `#/components/schemas/${id}`, io: "input"}).schemas;
// $schema and $id are not needed inside an OpenAPI document
const schemas = Object.fromEntries(
    Object.entries(jsonSchemas).map(([id, {$schema, $id, ...schema}]) => [id, schema])
);

export const openAPIDocument = {
    openapi: "3.1.0",
    info: {
        title: "GalaxyBot Image Classifier",
        version,
        description: "Classifies images from an S3-compatible object storage with the OpenAI Moderation API."
    },
    paths: {
        "/api/v1/classifyImage": {
            post: {
                summary: "Classify an image",
                description: "Downloads the image from the bucket, classifies it and optionally deletes it if it is flagged. Only accepted with the Host header `localhost:<port>` or `172.18.0.1:<port>`.",
                requestBody: {required: true, content: {"application/json": {schema: ref("ClassifyImageRequest")}}},
                responses: {
                    200: json(ref("ClassifyImageResponse"), "Image classified"),
                    400: json(ref("ErrorResponse"), "Invalid request body"),
                    403: json({type: "object", properties: {error: {type: "string", const: "Invalid Host"}}}, "Request from a host that is not allowed"),
                    500: json(ref("ErrorResponse"), "Image could not be loaded or classified")
                }
            }
        }
    },
    components: {schemas}
};
