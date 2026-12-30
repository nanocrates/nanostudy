import {compare, hash} from "bcrypt";

const SALT_DEPTH: number = 11;

// Bcrypt automatically handles salting - this is secure.
export async function hashPassword(password: string): Promise<string> {
    return await hash(password, SALT_DEPTH);
}

export async function matchPassword(
    attempt: string,
    correct: string,
): Promise<boolean> {
    return await compare(attempt, correct);
}