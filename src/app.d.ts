// See https://svelte.dev/docs/kit/types#app.d.ts
// For information about these interfaces
import type {User} from "#lib/types/user.ts";

declare global {
    namespace App {
        // Interface Error {}
        interface Locals {
            user: User | null;
        }
        // Interface PageData {}
        // Interface PageState {}
        // Interface Platform {}
    }
}

import type { MathfieldElementAttributes } from "mathlive";

declare namespace svelteHTML {
    interface IntrinsicElements {
        "math-field": MathfieldElementAttributes;
    }
}


