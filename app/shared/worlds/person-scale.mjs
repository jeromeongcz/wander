/** One world scale for flat people, independent of room and camera. */
export const WORLD_PERSON_SCALE=.76;
export const worldPersonScale=actor=>(actor?.scale??1)*WORLD_PERSON_SCALE;
