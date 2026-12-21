import {Readable} from "stream";
import {Client} from "minio";
import OpenAI from "openai";
import config from "../../config.json";
import {ObjectStorage} from "../Utils/ObjectStorage";
import {logLevel, logModule, Utils} from "../Utils/Utils";
import {WebServerResponse} from "../WebServer";
import {ClassifyImageBody} from "../Schemas/ClassifyImageSchema";

type MetaData = ClassifyImageBody["metaData"];

type ModerationScores = Record<string, number>;

export class ImageClassificationHandler {
    private readonly bucket: string;
    private readonly s3: Client;
    private readonly openAI: OpenAI;

    constructor() {
        this.s3 = ObjectStorage.getS3();
        this.bucket = config.s3.bucket;
        this.openAI = new OpenAI({
            apiKey: config.openAI.key
        });
    }

    /**
     * Classify an image from the S3 Bucket
     * @param key - S3 Key of the image
     * @param metaData - MetaData from the request (userID, guildID)
     * @param deleteImage - Delete the image in S3 if it's NSFW
     * @returns The classification results, rejects with a WebServerResponse on errors
     */
    async classifyImage(key: string, metaData: MetaData, deleteImage = false): Promise<WebServerResponse> {
        Utils.log(logLevel.INFO, logModule.OBJECT_STORAGE, `Downloading Image: ${key}`);
        let buffer: Buffer;
        try {
            buffer = await this.streamToBuffer(await this.s3.getObject(this.bucket, key));
        } catch (e: any) {
            Utils.log(logLevel.ERROR, logModule.OBJECT_STORAGE, `Could not download Image: ${key}`, e?.message);
            throw this.errorResponse(404, "Image not found in S3 Bucket", key, e?.message);
        }

        // Create a DataURI from the buffer depending on the file type
        const dataURI = `data:image/${key.split(".")[1]};base64,${buffer.toString('base64')}`;

        Utils.log(logLevel.INFO, logModule.OPENAI, `Classifying Image: ${key}`);
        let moderation: OpenAI.ModerationCreateResponse;
        try {
            moderation = await this.openAI.moderations.create({
                model: "omni-moderation-latest",
                input: [{type: "image_url", image_url: {url: dataURI}}]
            });
        } catch (err: any) {
            Utils.log(logLevel.ERROR, logModule.OPENAI, err);
            throw this.errorResponse(500, "Error Classifying Image with OpenAI", key, err?.message);
        }

        const predictions = moderation.results[0];
        if (!predictions) {
            throw this.errorResponse(500, "Error Classifying Image with OpenAI", key, "No results found");
        }
        Utils.log(logLevel.INFO, logModule.OPENAI, `Image has ${predictions.flagged ? "been flagged" : "not been flagged"} as NSFW`);

        if (predictions.flagged) {
            if (deleteImage) {
                this.s3.removeObject(this.bucket, key).then(() => {
                    Utils.log(logLevel.INFO, logModule.OBJECT_STORAGE, `Deleted Image by classification: ${key}`);
                }).catch((e) => {
                    Utils.log(logLevel.ERROR, logModule.OBJECT_STORAGE, `Could not delete Image: ${key}`, e?.message);
                });
            }
            this.logToDiscord(metaData, key, {...predictions.category_scores}, deleteImage);
        }

        return {
            status: 200,
            message: "Image Classified",
            data: {
                key: key,
                bucket: this.bucket,
                flagged: predictions.flagged,
                categories: predictions.categories,
                scores: predictions.category_scores,
                deletedImage: predictions.flagged && deleteImage
            }
        };
    }

    private errorResponse(status: number, message: string, key: string, error?: string): WebServerResponse {
        return {status, message, data: {key, bucket: this.bucket, error}};
    }

    private async streamToBuffer(stream: Readable): Promise<Buffer> {
        const chunks: Buffer[] = [];
        for await (const chunk of stream) chunks.push(chunk);
        return Buffer.concat(chunks);
    }

    private logToDiscord(metaData: MetaData, key: string, scores: ModerationScores, deleteImage: boolean) {
        const imageURL = `https://s3.galaxybot.app/${this.bucket}/${key}`;
        const embedData = {
            content: null,
            embeds: [
                {
                    title: "Image has been Flagged",
                    description: `Uploaded Image by <@${metaData.userID}> has been flagged with following details`,
                    color: null,
                    fields: [
                        {name: "User", value: `<@${metaData.userID}>`, inline: true},
                        {
                            name: "Guild",
                            value: `[${metaData.guildID}](https://dash.galaxybot.app/server/${metaData.guildID})`,
                            inline: true
                        },
                        {name: "Image", value: deleteImage ? "*Deleted*" : `[Link](${imageURL})`, inline: true},
                        {name: "Action", value: deleteImage ? "Image has been deleted" : "Image has been kept", inline: true},
                        ...Object.entries(scores).map(([name, value]) => ({
                            name,
                            value: Math.floor(value * 100) + "%",
                            inline: true
                        }))
                    ],
                    timestamp: new Date().toISOString(),
                    image: {
                        url: deleteImage ? null : imageURL
                    }
                }
            ],
            attachments: []
        };

        Utils.sendDiscordWebhook(config.discord.webhook, embedData);
    }
}
