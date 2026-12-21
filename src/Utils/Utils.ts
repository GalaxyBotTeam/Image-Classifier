import chalk from "chalk";
import fs from 'fs';
import axios from "axios";

export const logLevel = {
    SUCCESS: " [ " + chalk.greenBright("SUCCESS") + " ]",                      // [ SUCCESS ]#
    DEBUG: " [ " + chalk.cyan("DEBUG") + " ]  ",                      // [ DEBUG ]  #
    INFO: " [ " + chalk.blueBright("INFO") + " ]   ",                      // [ INFO ]   #
    WARN: " [ " + chalk.yellow("WARN") + " ]   ",                      // [ WARN ]   #
    ERROR: " [ " + chalk.bgRed.bold.white("ERROR") + " ]  "     // [ ERROR ]  #

}

const rawLogModules = {
    WEBSERVER: chalk.bold.magenta("WebServer"),
    GALAXYBOT: chalk.bold.blue("GalaxyBot"),
    OPENAI: chalk.bold.cyan("OpenAI"),
    OBJECT_STORAGE: chalk.bold.red("ObjectStorage"),
    WEBHOOK: chalk.bold.yellow("Webhook"),
    STATUS: chalk.bold.green("Status"),
}

// Calculate the maximum length of the longest module name (without ANSI color codes)
const maxLength = Math.max(
    ...Object.values(rawLogModules).map(m => m.replace(/\x1B\[[0-9;]*m/g, "").length)
);

// Bring back typesafety by mapping the rawLogModules to a new object
export const logModule: Record<keyof typeof rawLogModules, string> = Object.fromEntries(
    Object.entries(rawLogModules).map(([key, value]) => {
        const plainTextLength = value.replace(/\x1B\[[0-9;]*m/g, "").length;
        const padding = " ".repeat(maxLength - plainTextLength);
        return [key, ` [ ${value} ]${padding}`];
    })
) as Record<keyof typeof rawLogModules, string>;



const ANSI_PATTERN = /[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g;
const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000;

const logFilePath = (date: Date) => `logs/logfile-${date.toISOString().split("T")[0]}.log`;

export class Utils {
    /**
     * Log to the console and to the daily log file in logs/
     * @param logLevel {logLevel} The Loglevel with the messages should be logged
     * @param logModule {logModule} The LogModule is the Type or the Module where the Log are from
     * @param messages {String} Messages can be an Array of messages like console.log (e.g. "message1", "message2", "message3", ...)
     */
    static log(logLevel: string, logModule: string, ...messages: string[]): void {
        const message = messages.join(" ");
        const timestamp = Utils.getTimestamp();

        const plainLine = timestamp + logLevel.replaceAll(ANSI_PATTERN, "") + logModule.replaceAll(ANSI_PATTERN, "") + ": " + message + "\n";
        fs.appendFile(logFilePath(new Date()), plainLine, (err) => {
            if (err) console.error(err);
        });
        console.log(timestamp + logLevel + logModule + ":", message);

        // Remove the log file from two weeks ago
        const oldLogFile = logFilePath(new Date(Date.now() - TWO_WEEKS_MS));
        if (fs.existsSync(oldLogFile)) {
            fs.unlink(oldLogFile, (err) => {
                if (err) console.error(err);
            });
        }
    }


    static getTimestamp() {

        return new Date().toLocaleString('de-DE', {
            timeZone: "Europe/Berlin",
            year: 'numeric',
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        })?.replace(".", '-')?.replace(".", '-')?.replace(",", "");
    }

    static sendDiscordWebhook(webhook: string, data: object) {
        axios.post(webhook, data).catch((error) => {
            Utils.log(logLevel.ERROR, logModule.WEBHOOK, "Error sending Discord Webhook: " + error);
        });
    }

}
