import type { Transport } from "@sveltejs/kit/hooks";

import { QuestionSchedule, StudySchedule } from "#lib/types/schedule.ts";
import { User } from "#lib/types/user.ts";
import { UserStatistics } from "#lib/user/statistics.ts";

const models: Record<string, any> = {
  QuestionSchedule,
  StudySchedule,
  User,
  UserStatistics,
};

export const transport: Transport = {
  Model: {
    decode: ([name, data]: [string, any]) => {
      const Cls = models[name];
      return Cls ? Object.assign(Object.create(Cls.prototype), data) : data;
    },
    encode: (v: any) => v?.constructor?.name in models && [v.constructor.name, { ...v }],
  },
  PlainModel: {
    encode: (v: unknown) =>
      typeof v === "object" && v !== null && v.constructor !== Object && !Array.isArray(v)
        ? { ...v }
        : false,
    decode: (data: Record<string, unknown>) => data,
  },
};
