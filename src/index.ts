import {WebServer} from './WebServer';
import config from "../config.json";
import {Utils, logLevel, logModule} from "./Utils/Utils";
import {ObjectStorage} from "./Utils/ObjectStorage";
import axios from "axios";

async function start() {
    Utils.log(logLevel.INFO, logModule.GALAXYBOT, "Starting GalaxyBot- NSFW Classifier");
    new ObjectStorage(config);
    new WebServer().start();
}

start().then(async () => {
    // Ready for Pterodactyl JS Egg
    console.log("Ready!")
    Utils.log(logLevel.SUCCESS, logModule.GALAXYBOT, "GalaxyBot - NSFW Classifier started");

    if (config.status.enabled) {
        await status();
        setInterval(async () => {
            await status();
        }, config.status.interval)
    }
}).catch((e) => {
    Utils.log(logLevel.ERROR, logModule.GALAXYBOT, e);
    process.exit(1);
});

async function status() {
    await axios.get(`${config.status.heartbeatUrl}?status=up&msg=OK&ping=42`).catch((e) => {
        Utils.log(logLevel.ERROR, logModule.STATUS, "Error while sending status heartbeat:", e?.message);
    })
}
