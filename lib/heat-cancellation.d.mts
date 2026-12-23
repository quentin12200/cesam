export const HEAT_CANCELLATION_TYPE: "CANCEL_CHALEUR";
export type HeatSnapshot = {id:string; animalId:string; date:string; notes:string|null; createdAt:string; updatedAt:string};
type HeatRecord = Omit<HeatSnapshot,"date"|"createdAt"|"updatedAt"> & {date:string|Date;createdAt:string|Date;updatedAt:string|Date};
export function heatCancellationStep(heat: HeatRecord): {op:"create";model:"chaleur";data:HeatSnapshot};
export function readHeatCancellation(revertData:string): HeatSnapshot|null;
