import { ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { AbstractControlOptions, FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { CheckboxReadOnlyDirective } from 'src/app/shared/directives/checkboxReadOnly.directive';
import { ColorReadOnlyDirective } from 'src/app/shared/directives/colorReadOnly.directive';
import { ReadOnlyDirective } from 'src/app/shared/directives/readOnly.directive';
import { Color } from 'src/app/shared/models/color/color.models';
import { VisualizationPieceAppearance } from 'src/app/shared/models/visualization/visualizationPieceAppearance.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';

/** Edita la apariencia de una pieza que se pinta sobre el modelo BIM: su color, su opacidad y si se ve a través del modelo. */
@Component({
	selector: 'app-visualization-appearance-panel',
	imports: [
		FormsModule,
		MatFormFieldModule,
		MatInputModule,
		MatSlideToggleModule,
		CheckboxReadOnlyDirective,
		ColorReadOnlyDirective,
		ReadOnlyDirective
	],
	templateUrl: './appearancePanel.component.html',
	styleUrl: './appearancePanel.component.scss'
})
export class VisualizationAppearancePanelComponent implements OnChanges, OnDestroy {
	//#region DECORATORS

	/** Apariencia que se edita. El panel cambia sus datos directamente. */
	@Input() public Appearance: VisualizationPieceAppearance = new VisualizationPieceAppearance(
		new Color(VisualizationPieceAppearance.DEFAULT_COLOR)
	);

	/** `true` si el usuario puede cambiar la apariencia. */
	@Input() public CanEdit: boolean = false;

	/** Se emite cuando se ha cambiado algún dato de la apariencia. */
	@Output() public changed: EventEmitter<void> = new EventEmitter<void>();

	//#endregion DECORATORS

	//#region PUBLIC CONSTANTS

	/** Opciones de los campos cuyo valor se toma al salir del campo, no a cada tecla, para no cambiarlo mientras se escribe. */
	public readonly BLUR_OPTIONS: AbstractControlOptions = { updateOn: 'blur' };

	/** Opacidad máxima en porcentaje. */
	public readonly MAX_OPACITY_PERCENT: number = VisualizationPieceAppearance.MAX_OPACITY_PERCENT;

	/** Opacidad mínima en porcentaje. */
	public readonly MIN_OPACITY_PERCENT: number = VisualizationPieceAppearance.MIN_OPACITY_PERCENT;

	/** Cuánto cambia la opacidad (en porcentaje) con las flechas de la casilla. */
	public readonly OPACITY_STEP: number = 5;

	//#region LANGUAGE TEXTS

	/** Etiqueta del color. */
	public readonly COLOR_TEXT: string = LanguageManager.GetText('VAP_COLOR');

	/** Etiqueta de la opacidad. */
	public readonly OPACITY_TEXT: string = LanguageManager.GetText('VAP_OPACITY');

	/** Interruptor de ver la pieza a través del modelo. */
	public readonly VISIBLE_THROUGH_MODEL_TEXT: string = LanguageManager.GetText('VAP_VISIBLE_THROUGH_MODEL');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PUBLIC PROPERTIES

	/** `true` si los campos solo se pueden leer: el usuario no puede cambiar la apariencia. */
	public IsReadOnly: boolean = true;

	/** Opacidad en porcentaje, de 0 a 100. */
	public OpacityPercent: number = this.MAX_OPACITY_PERCENT;

	//#endregion PUBLIC PROPERTIES

	//#region PRIVATE PROPERTIES

	/** Detector de cambios, para que una casilla enseñe el valor corregido aunque coincida con el que ya tenía el modelo. */
	private readonly _ChangeDetector: ChangeDetectorRef;

	//#endregion PRIVATE PROPERTIES

	//#region CONSTRUCTOR

	/** @param changeDetector Detector de cambios del panel. */
	constructor(changeDetector: ChangeDetectorRef) {
		this._ChangeDetector = changeDetector;
	}

	//#endregion CONSTRUCTOR

	//#region EMITTERS

	private emitChanged(): void {
		this.changed.emit();
	}

	//#endregion EMITTERS

	//#region ANGULAR LIFECYCLE

	public ngOnChanges(): void {
		this.IsReadOnly = !this.CanEdit;
		this.OpacityPercent = Math.round(this.Appearance.Opacity * this.MAX_OPACITY_PERCENT);
	}

	public ngOnDestroy(): void {
		this.changed.complete();
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public OnColorChanged(color: string): void {
		this.Appearance.Color = new Color(color);
		this.emitChanged();
	}

	public OnOpacityChanged(percent: number | null): void {
		if (!CheckUtils.IsNull(percent)) {
			// Una opacidad fuera de rango se deja en el límite más cercano. Primero se enseña lo escrito y luego lo corregido: si el
			// límite ya era el valor de antes, la casilla no se enteraría de que debe cambiar lo que muestra.
			this.OpacityPercent = percent;
			this._ChangeDetector.detectChanges();
			this.OpacityPercent = Math.min(this.MAX_OPACITY_PERCENT, Math.max(this.MIN_OPACITY_PERCENT, percent));
			this.Appearance.Opacity = this.OpacityPercent / this.MAX_OPACITY_PERCENT;
			this.emitChanged();
		} else {
			// Casilla vacía: la apariencia conserva su opacidad
		}
	}

	public OnVisibleThroughModelChanged(isOn: boolean): void {
		this.Appearance.VisibleThroughModel = isOn;
		this.emitChanged();
	}

	//#endregion SUBSCRIBERS
}
