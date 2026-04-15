import chalk from "chalk";
import Table from "cli-table3";

export const logger = {
  success(message: string): void {
    console.log(chalk.green(`  ✓  ${message}`));
  },

  error(message: string): void {
    console.log(chalk.red(`  ✗  ${message}`));
  },

  warning(message: string): void {
    console.log(chalk.yellow(`  ⚠  ${message}`));
  },

  info(message: string): void {
    console.log(chalk.blue(`  ℹ  ${message}`));
  },

  header(title: string): void {
    console.log(chalk.bold.cyan(`\n${title}`));
  },

  table(headers: string[], rows: string[][]): void {
    const table = new Table({
      head: headers.map((h) => chalk.bold(h)),
      style: { head: [], border: ["grey"] },
    });
    for (const row of rows) {
      table.push(row);
    }
    console.log(table.toString());
  },

  divider(): void {
    console.log(chalk.grey("─".repeat(60)));
  },

  blank(): void {
    console.log();
  },

  plain(message: string): void {
    console.log(message);
  },
};
