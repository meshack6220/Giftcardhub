import { z } from 'zod'
import { isGiftCardCodeValid } from './code'

export const codeSchema = z
  .string()
  .refine(isGiftCardCodeValid, 'Enter a code with 8 to 32 letters or numbers.')
export const emailSchema = z.string().trim().email('Enter a valid email address.')

export const redeemSchema = z.object({ code: codeSchema })
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(8, 'Password must be at least 8 characters.'),
})
export const registerSchema = loginSchema.extend({
  name: z
    .string()
    .trim()
    .min(2, 'Enter your name.')
    .max(80, 'Name must be 80 characters or fewer.'),
})
export const forgotPasswordSchema = z.object({ email: emailSchema })
export const resetPasswordSchema = z
  .object({
    newPassword: z.string().min(8, 'Password must be at least 8 characters.').max(128),
    confirmPassword: z.string(),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })
