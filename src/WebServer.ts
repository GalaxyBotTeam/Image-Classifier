import cors from "cors";
import express, {NextFunction, Request, Response} from "express";
import {Scalar} from "@scalar/express-api-reference";
import {Utils, logLevel, logModule} from "./Utils/Utils";
import config from "../config.json";
import {ImageClassificationHandler} from "./Handler/ImageClassificationHandler";
import {ClassifyImageSchema} from "./Schemas/ClassifyImageSchema";
import {openAPIDocument} from "./Docs/OpenAPI";

export type WebServerResponse = {
    status: number,
    message: string,
    data: unknown
}

// docs is optional, so older config.json files without it keep compiling
const webServerConfig: { port: number, docs?: boolean } = config.webServer;

export class WebServer {
    start() {
        Utils.log(logLevel.INFO, logModule.WEBSERVER, "Starting Webserver");

        const app = express();
        const port = webServerConfig.port;
        const imageClassificationHandler = new ImageClassificationHandler();

        //
        // Middleware
        //
        app.use(express.json());
        app.use(cors(), (req: Request, res: Response, next: NextFunction) => {
            res.setHeader("X-Powered-By", "GalaxyBot");
            res.setHeader("Access-Control-Allow-Origin", "127.0.0.1");
            res.setHeader("Content-Type", "application/json");
            const reqUri = req.originalUrl.length > 61 ? req.originalUrl.substring(0, 61) + "..." : req.originalUrl;
            if (config.debug) Utils.log(logLevel.DEBUG, logModule.WEBSERVER, "RequestURI " + reqUri);
            next();
        });

        /**
         * Only allow requests from the expected hosts
         * localhost == Testing with Insomnia, 172.18.0.1 == Bot
         */
        function checkHost(req: Request, res: Response, next: NextFunction) {
            if (req.headers.host === `localhost:${port}` || req.headers.host === `172.18.0.1:${port}`) {
                next();
            } else {
                res.status(403).json({error: "Invalid Host"});
            }
        }

        //
        // Routes
        //

        // Classify an image from the S3 bucket, the body is described by ClassifyImageSchema
        app.post("/api/v1/classifyImage", checkHost, (req: Request, res: Response) => {
            const parsed = ClassifyImageSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({
                    status: 400,
                    message: "Bad Request",
                    data: {
                        error: "Invalid Parameters",
                        issues: parsed.error.issues.map((issue) => ({
                            path: issue.path.join("."),
                            message: issue.message
                        }))
                    }
                });
                return;
            }

            const {key, metaData, deleteByClassification} = parsed.data;
            imageClassificationHandler.classifyImage(key, metaData, deleteByClassification).then((results) => {
                res.status(200).json(results);
            }).catch((error) => {
                Utils.log(logLevel.ERROR, logModule.WEBSERVER, "In Webserver", error?.message);
                res.status(500).json({
                    status: 500,
                    message: "Internal Server Error",
                    data: {
                        error: error?.message
                    }
                });
            });
        });

        // API documentation, enable with webServer.docs: true
        if (webServerConfig.docs) {
            app.get("/openapi.json", (_req: Request, res: Response) => {
                res.json(openAPIDocument);
            });
            app.get("/docs", Scalar({url: "/openapi.json", pageTitle: "GalaxyBot Image Classifier API"}));
            Utils.log(logLevel.INFO, logModule.WEBSERVER, `API docs enabled on /docs`);
        }

        app.listen(port, () => {
            Utils.log(logLevel.SUCCESS, logModule.WEBSERVER, "WebServer started on port " + port);
        });
    }
}
