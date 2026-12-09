import { z } from "zod";

export const loginFormSchema = z.object({
  username: z.string().trim().min(1, { message: "required" }),
  password: z.string().min(1, { message: "required" }),
});

export type LoginFormInput = z.input<typeof loginFormSchema>;
export type LoginForm = z.output<typeof loginFormSchema>;
