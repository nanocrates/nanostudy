// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type {User} from "#lib/types/user.ts";

declare global {
    namespace App {
        // interface Error {}
        interface Locals {
            user: User | null;
        }
        // interface PageData {}
        // interface PageState {}
        // interface Platform {}
    }
}

import { type MathfieldElementAttributes } from "mathlive";

declare namespace svelteHTML {
    interface IntrinsicElements {
        "math-field": MathfieldElementAttributes;
    }
}

export {};
