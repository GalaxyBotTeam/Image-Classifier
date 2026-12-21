import {z} from "zod";

// Discord snowflakes are numeric IDs, transported as strings
const snowflake = z.string().regex(/^\d{17,20}$/, "Must be a Discord snowflake");

export const ClassifyImageSchema = z.object({
    key: z.string().min(1),                // Object key in the S3 bucket
    metaData: z.object({
        userID: snowflake,
        guildID: snowflake
    }),
    deleteByClassification: z.boolean()
});

export type ClassifyImageBody = z.infer<typeof ClassifyImageSchema>;
