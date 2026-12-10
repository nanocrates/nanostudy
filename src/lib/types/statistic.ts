export class Statistic {
    constructor(
        public title: string,
        public displayType: StatisticDisplayType,
    ) {}
}

export class StatisticDatapoint {
    constructor(
        public label: string,
        public value: number,
    ) {}
}

export enum StatisticDisplayType {
    BigNumber,
}
