/** Contrato de las clases que se pueden copiar para editar la copia sin tocar el original. `T` es la clase de la copia. */
export interface ICloneable<T> {
	/**
	 * Hace una copia independiente de la instancia.
	 * @returns La copia.
	 */
	Clone(): T;
}
