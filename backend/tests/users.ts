import request from "supertest";
import { app } from "@/app.js";
import { Prisma } from "@/generated/prisma/client.js";
import { hashPassword } from "@/lib/password.js";
import { prisma } from "@/lib/prisma.js";

const PASSWORD = "super-secret";

export async function createUser(
  username: string,
  overrides: Partial<Prisma.UserCreateInput> = {},
) {
  return prisma.user.create({
    data: {
      username,
      email: `${username}@example.com`,
      passwordHash: await hashPassword(PASSWORD),
      name: "Test",
      lastname: "User",
      ...overrides,
    },
  });
}

/** Logs in through the API and returns the `Authorization` header value. */
export async function logIn(username: string, password = PASSWORD) {
  const response = await request(app)
    .post("/api/auth/login")
    .send({ username, password })
    .expect(200);
  return `Bearer ${response.body.data.accessToken}`;
}

/** An agent that sends an admin's access token with every request. */
export async function adminAgent() {
  await createUser("root", { role: "ADMIN" });
  return request.agent(app).set("Authorization", await logIn("root"));
}
