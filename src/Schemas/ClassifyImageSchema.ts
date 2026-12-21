import {z} from "zod";

// Discord snowflakes are numeric IDs, transported as strings
const snowflake = z.string().regex(/^\d{17,20}$/, "Must be a Discord snowflake");

export const ClassifyImageSchema = z.object({
    key: z.string().min(1).meta({description: "Object key of the image in the S3 bucket"}),
    metaData: z.object({
        userID: snowflake.meta({description: "Discord user ID, used for the Discord log", example: "123456789012345678"}),
        guildID: snowflake.meta({description: "Discord guild ID, used for the Discord log", example: "876543210987654321"})
    }),
    deleteByClassification: z.boolean().meta({description: "Delete the image from the bucket if it is flagged"})
}).meta({id: "ClassifyImageRequest"});

export type ClassifyImageBody = z.infer<typeof ClassifyImageSchema>;

// Response schemas, used for the OpenAPI document
const moderationCategories = [
    "harassment", "harassment/threatening", "sexual", "hate", "hate/threatening", "illicit", "illicit/violent",
    "self-harm/intent", "self-harm/instructions", "self-harm", "sexual/minors", "violence", "violence/graphic"
] as const;

const categoryRecord = <T extends z.ZodType>(value: T) =>
    z.object(Object.fromEntries(moderationCategories.map((category) => [category, value])) as Record<typeof moderationCategories[number], T>);

export const ClassifyImageResponseSchema = z.object({
    status: z.literal(200),
    message: z.string(),
    data: z.object({
        key: z.string(),
        bucket: z.string(),
        flagged: z.boolean(),
        categories: categoryRecord(z.boolean()),
        scores: categoryRecord(z.number()),
        deletedImage: z.boolean()
    })
}).meta({id: "ClassifyImageResponse"});

export const ErrorResponseSchema = z.object({
    status: z.number(),
    message: z.string(),
    data: z.object({
        error: z.string().optional(),
        issues: z.array(z.object({path: z.string(), message: z.string()})).optional()
    })
}).meta({id: "ErrorResponse"});
