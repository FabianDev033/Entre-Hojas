import "dotenv/config";
import pool from "../config/database.js";
import { container } from "../main/container.js";

const readArgument = (name: string) => {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
};

const user = readArgument("user");
const password = readArgument("password");

if (!user || !password) {
  console.error("Usage: pnpm create-user -- --user <user> --password <password>");
  process.exitCode = 1;
} else {
  try {
    const result = await container.setPassword.execute(user, password);
    console.log(result === "created" ? `User '${user}' created.` : `Password updated for user '${user}'.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
