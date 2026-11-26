import type { PageServerLoad } from './$types';
import { requireLogin } from '#lib/server/auth.ts';

export const load: PageServerLoad = async ({ params }) => {
    const user = requireLogin();

    return {
        user
    };
};

