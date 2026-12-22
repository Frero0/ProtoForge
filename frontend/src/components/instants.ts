/** Istante UTC leggibile, senza perdere il fuso: i servizi inviano sempre UTC. */
export const instant = (value: string) => `${value.slice(0, 10)} ${value.slice(11, 19)} UTC`;
export const clock = (value: number) => new Date(value).toLocaleTimeString('it-IT');
