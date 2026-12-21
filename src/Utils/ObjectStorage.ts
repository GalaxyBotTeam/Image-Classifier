import {Utils, logLevel, logModule} from "./Utils";
import {Client} from "minio";
let s3: Client | null | undefined = null;

// Any S3-compatible object storage (AWS S3, MinIO, Garage, R2, ...)
export type ObjectStorageConfig = {
    s3: {
        endPoint: string;
        accessKey: string;
        secretKey: string;
        port?: number;
        useSSL: boolean;
        region?: string;
    };
};

export class ObjectStorage {
    private readonly s3: Client;
    constructor(config: ObjectStorageConfig) {
        Utils.log(logLevel.INFO, logModule.OBJECT_STORAGE, "Connecting to Object Storage");
        this.s3 = new Client({
            endPoint: config.s3.endPoint,
            port: config.s3.useSSL ? undefined : config.s3.port,
            region: config.s3.region || 'eu-central-1',
            useSSL: config.s3.useSSL,
            accessKey: config.s3.accessKey,
            secretKey: config.s3.secretKey
        });
        s3 = this.s3;
        Utils.log(logLevel.SUCCESS, logModule.OBJECT_STORAGE, "Connected to Object Storage");
    }

    getS3() {
        return this.s3;
    }

    static getS3(): Client {
        return <Client>s3;
    }

}
