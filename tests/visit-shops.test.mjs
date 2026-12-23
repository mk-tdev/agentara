import test from "node:test";
import { doors } from "../src/rooms.js";
import { visitAll } from "./helpers.mjs";

test("the visitor can walk to every shop and public building, go in, and come out", () =>
  visitAll(doors.filter((k) => !k.startsWith("house"))));
