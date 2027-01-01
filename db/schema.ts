import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
export const rounds = sqliteTable("wild_rounds",{
  ticket: text("ticket").primaryKey(),
  started: integer("started").notNull(),
  finished: integer("finished"),
  nickname: text("nickname"),
  score: integer("score")
}, t => [
  index("wild_leaders").on(t.score,t.finished),
  index("wild_expiry").on(t.finished,t.started)
]);
