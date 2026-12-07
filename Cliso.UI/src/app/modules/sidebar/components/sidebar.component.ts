import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { Component, OnDestroy, OnInit, Type } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { ApplicationSettingsEditorComponent } from 'src/app/modules/applicationSettingsEditor/components/applicationSettingsEditor.component';
import { BimModelEditorComponent } from 'src/app/modules/bimModelEditor/components/bimModelEditor.component';
import { UserEditorComponent } from 'src/app/modules/userEditor/components/userEditor.component';
import { VisualizationEditorComponent } from 'src/app/modules/visualizationEditor/components/visualizationEditor.component';
import { ServerStatusIndicatorComponent } from 'src/app/shared/components/serverStatusIndicator/serverStatusIndicator.component';
import { IconName } from 'src/app/shared/definitions/icons.definitions';
import { NotificationLevel } from 'src/app/shared/definitions/notifications.definitions';
import { AppRoute } from 'src/app/shared/definitions/routes.definitions';
import { Permission } from 'src/app/shared/definitions/user.definitions';
import { TryGetResult } from 'src/app/shared/models/common/tryGetResult.models';
import { DataAccessService } from 'src/app/shared/services/dataAccess.service';
import { NotificationService } from 'src/app/shared/services/notification.service';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { ErrorUtils } from 'src/app/shared/utils/error.utils';
import { HttpRequestCanceller } from 'src/app/shared/utils/httpRequestCanceller.utils';
import { IconsUtils } from 'src/app/shared/utils/icons.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { LocalStorageManager } from 'src/app/shared/utils/localStorage/localStorageManager.utils';
import { RequestUtils } from 'src/app/shared/utils/request.utils';
import { LoggedUserManager } from 'src/app/shared/utils/session/loggedUserManager.utils';
import { SessionManager } from 'src/app/shared/utils/session/sessionManager.utils';

/** Barra lateral de navegación: el botón de inicio, el panel de edición y, abajo, el usuario actual. */
@Component({
	selector: 'app-sidebar',
	imports: [
		CdkConnectedOverlay,
		CdkOverlayOrigin,
		MatButtonModule,
		MatListModule,
		MatMenuModule,
		MatTooltipModule,
		RouterLink,
		RouterLinkActive,
		ServerStatusIndicatorComponent
	],
	templateUrl: './sidebar.component.html',
	styleUrl: './sidebar.component.scss'
})
export class SidebarComponent implements OnDestroy, OnInit {
	//#region PUBLIC CONSTANTS

	/** Separación, en píxeles, entre el botón de edición y su panel. */
	public readonly EDITION_PANEL_GAP: number = 0;

	/** Milisegundos que se espera, tras mostrar la barra, para descargar los editores en segundo plano. */
	public readonly PRELOAD_DELAY: number = 1000;

	/** Ancho máximo del editor: ocupa toda la pantalla en móvil. */
	public readonly EDITOR_MAX_WIDTH: string = '100vw';

	/** Alto máximo del editor: ocupa toda la pantalla en móvil. */
	public readonly EDITOR_MAX_HEIGHT: string = '100dvh';

	//#region LANGUAGE TEXTS

	/** Texto del botón del panel de edición. */
	public readonly EDITION_TEXT: string = LanguageManager.GetText('SIDEBAR_EDITION');

	/** Aviso de que no se ha podido abrir el editor. */
	public readonly EDITOR_ERROR_TEXT: string = LanguageManager.GetText('SIDEBAR_EDITOR_ERROR');

	/** Texto del botón de inicio. */
	public readonly HOME_TEXT: string = LanguageManager.GetText('WEB_HOME');

	/** Aviso de que no se ha podido cerrar la sesión. */
	public readonly LOGOUT_ERROR_TEXT: string = LanguageManager.GetText('SIDEBAR_LOGOUT_ERROR');

	/** Texto del botón que cierra la sesión. */
	public readonly LOGOUT_TEXT: string = LanguageManager.GetText('SIDEBAR_LOGOUT');

	/** Nombre accesible del botón que despliega el menú en móvil. */
	public readonly MENU_TEXT: string = LanguageManager.GetText('SIDEBAR_MENU');

	/** Texto de la entrada de modelos. */
	public readonly MODELS_TEXT: string = LanguageManager.GetText('WEB_MODELS');

	/** Texto de la entrada de parámetros. */
	public readonly SETTINGS_TEXT: string = LanguageManager.GetText('WEB_SETTINGS');

	/** Texto de la entrada de usuarios. */
	public readonly USERS_TEXT: string = LanguageManager.GetText('WEB_USERS');

	/** Texto de la entrada de visualizaciones. */
	public readonly VISUALIZATIONS_TEXT: string = LanguageManager.GetText('WEB_VISUALIZATIONS');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PUBLIC PROPERTIES

	/** `true` si el usuario puede abrir el editor de los modelos BIM. */
	public CanEditBimModels: boolean = LoggedUserManager.HasPermission(Permission.BIM_MODELS_EDIT);

	/** `true` si el usuario puede abrir el editor de los parámetros de la aplicación. */
	public CanEditSettings: boolean = LoggedUserManager.HasPermission(Permission.APPLICATION_PARAMETERS_EDIT);

	/** `true` si el usuario puede abrir el editor de los usuarios. */
	public CanEditUsers: boolean = LoggedUserManager.HasPermission(Permission.USERS_MANAGE);

	/** `true` si el usuario puede abrir el editor de las visualizaciones. */
	public CanEditVisualizations: boolean = LoggedUserManager.HasPermission(Permission.VISUALIZATIONS_CREATE);

	// Se calcula con las anteriores, por eso va después de ellas
	/** `true` si el usuario puede abrir alguno de los editores: si no, el panel de edición no se muestra. */
	public CanEdit: boolean = this.CanEditBimModels || this.CanEditSettings || this.CanEditUsers || this.CanEditVisualizations;

	/** Icono del botón del panel de edición. */
	public EditionIcon: string = IconsUtils.GetUrl(IconName.EDIT);

	/** Dónde se coloca el panel de edición: a la derecha del botón que lo despliega, alineado por arriba. */
	public EditionPanelPositions: ConnectedPosition[] = [
		{ originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top', offsetX: this.EDITION_PANEL_GAP }
	];

	/** `true` si, en el menú móvil, las entradas de edición están desplegadas. */
	public IsEditionExpanded: boolean = false;

	/** `true` si el panel de edición está abierto (desde `md`). */
	public IsEditionPanelOpen: boolean = false;

	/** Icono del botón de inicio. */
	public HomeIcon: string = IconsUtils.GetUrl(IconName.HOME);

	/** Ruta a la que lleva el botón de inicio. */
	public HomeRoute: string = '/' + AppRoute.HOME;

	/** `true` si el panel del usuario (con el cierre de sesión) está abierto (desde `md`). */
	public IsUserPanelOpen: boolean = false;

	/** Icono del botón que cierra la sesión. */
	public LogoutIcon: string = IconsUtils.GetUrl(IconName.LOGOUT);

	/** Icono del botón que despliega el menú en móvil. */
	public MenuIcon: string = IconsUtils.GetUrl(IconName.MENU);

	/** Icono del usuario. */
	public UserIcon: string = IconsUtils.GetUrl(IconName.USER);

	/** Alias del usuario de la sesión abierta. */
	public UserName: string = LoggedUserManager.GetNick();

	/** Dónde se coloca el panel del usuario: encima del botón que lo despliega, alineado por la izquierda. */
	public UserPanelPositions: ConnectedPosition[] = [{ originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom' }];

	//#endregion PUBLIC PROPERTIES

	//#region PRIVATE PROPERTIES

	/** Acceso al API. */
	private readonly _DataAccess: DataAccessService;

	/** Servicio de diálogos de Angular Material. */
	private readonly _Dialog: MatDialog;

	/** Corta las peticiones pendientes al destruir el componente. */
	private readonly _HttpRequestCanceller: HttpRequestCanceller = new HttpRequestCanceller();

	/** Avisa al usuario de los fallos. */
	private readonly _Notification: NotificationService;

	/** Temporizador de la descarga del editor en segundo plano. Es `null` si no hay ninguno pendiente. */
	private _PreloadTimeout: number | null = null;

	/** Navegación entre pantallas. */
	private readonly _Router: Router;

	//#endregion PRIVATE PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param dataAccess Acceso al API.
	 * @param dialog Servicio de diálogos de Angular Material.
	 * @param notification Avisa al usuario de los fallos.
	 * @param router Navegación entre pantallas.
	 */
	constructor(dataAccess: DataAccessService, dialog: MatDialog, notification: NotificationService, router: Router) {
		this._DataAccess = dataAccess;
		this._Dialog = dialog;
		this._Notification = notification;
		this._Router = router;
	}

	//#endregion CONSTRUCTOR

	//#region ANGULAR LIFECYCLE

	public ngOnDestroy(): void {
		this._HttpRequestCanceller.Destroy();
		this._Notification.UnwatchServer();

		if (!CheckUtils.IsNull(this._PreloadTimeout)) {
			window.clearTimeout(this._PreloadTimeout);
			this._PreloadTimeout = null;
		} else {
			// No hay nada pendiente
		}
	}

	public ngOnInit(): void {
		// Con la aplicación ya en pantalla, se empieza a avisar de los problemas del servidor
		this._Notification.WatchServer();
		// Con la barra ya en pantalla, se descargan los editores (ligeros: el visor 3D va aparte) para que abran sin espera al pulsarlos
		this._PreloadTimeout = window.setTimeout((): void => {
			import('src/app/modules/bimModelEditor/components/bimModelEditor.component').catch((error: unknown): void => {
				console.warn(
					`SidebarComponent.ngOnInit() => no se ha podido precargar el editor de modelos: ${ErrorUtils.GetMessage(error)}`
				);
			});
			import('src/app/modules/visualizationEditor/components/visualizationEditor.component').catch((error: unknown): void => {
				console.warn(
					`SidebarComponent.ngOnInit() => no se ha podido precargar el editor de visualizaciones: ${ErrorUtils.GetMessage(error)}`
				);
			});
		}, this.PRELOAD_DELAY);
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public async OnBimModelsClicked(): Promise<void> {
		this.IsEditionPanelOpen = false;

		try {
			// El editor no se descarga al arrancar la aplicación (aquí o, antes, en segundo plano): es ligero, y su visor 3D va aparte
			const editorClass: Type<BimModelEditorComponent> =
				await import('src/app/modules/bimModelEditor/components/bimModelEditor.component').then(
					(editorModule: { BimModelEditorComponent: Type<BimModelEditorComponent> }): Type<BimModelEditorComponent> =>
						editorModule.BimModelEditorComponent
				);

			// El botón del menú conserva el foco mientras el diálogo oculta la página a los lectores de pantalla: se le quita para que el foco pase al diálogo
			(document.activeElement as HTMLElement).blur();

			this._Dialog.open(editorClass, {
				ariaLabel: this.MODELS_TEXT,
				maxHeight: this.EDITOR_MAX_HEIGHT,
				maxWidth: this.EDITOR_MAX_WIDTH
			});
		} catch (error) {
			this._Notification.Send(this.EDITOR_ERROR_TEXT, NotificationLevel.DANGER);
			console.warn(`SidebarComponent.OnBimModelsClicked() => ${ErrorUtils.GetMessage(error)}`);
		}
	}

	public OnEditionPanelClosed(): void {
		this.IsEditionPanelOpen = false;
	}

	public OnEditionPanelKeyDown(event: KeyboardEvent): void {
		if (event.key === 'Escape') {
			this.IsEditionPanelOpen = false;
		} else {
			// Otra tecla: el panel sigue abierto
		}
	}

	public OnEditionPanelToggled(): void {
		this.IsEditionPanelOpen = !this.IsEditionPanelOpen;
	}

	public OnEditionToggleClicked(event: Event): void {
		// El menú se cierra al pulsar una entrada: aquí solo se despliega o pliega la sección
		event.stopPropagation();
		this.IsEditionExpanded = !this.IsEditionExpanded;
	}

	public async OnLogoutClicked(): Promise<void> {
		this.IsUserPanelOpen = false;

		try {
			const result: TryGetResult<void> = await RequestUtils.AwaitRequest(
				this._DataAccess.Auth.Logout(),
				this._HttpRequestCanceller
			);

			if (result.Success) {
				SessionManager.SetCurrentSession(null);
				// El modelo que se tenía abierto en Home es de este usuario: no se recupera al entrar otro
				LocalStorageManager.ClearLastBimModelConfiguration();
				await this._Router.navigateByUrl('/' + AppRoute.LOGIN);
			} else {
				// Petición cancelada: no hay nada que hacer
			}
		} catch (error) {
			this._Notification.SendApiError(error, this.LOGOUT_ERROR_TEXT, NotificationLevel.DANGER);
			console.warn(`SidebarComponent.OnLogoutClicked() => ${ErrorUtils.GetMessage(error)}`);
		}
	}

	public OnSettingsClicked(): void {
		this.IsEditionPanelOpen = false;

		try {
			// El botón del menú conserva el foco mientras el diálogo oculta la página a los lectores de pantalla: se le quita para que el foco pase al diálogo
			(document.activeElement as HTMLElement).blur();

			this._Dialog.open(ApplicationSettingsEditorComponent, {
				ariaLabel: this.SETTINGS_TEXT,
				maxHeight: this.EDITOR_MAX_HEIGHT,
				maxWidth: this.EDITOR_MAX_WIDTH
			});
		} catch (error) {
			this._Notification.Send(this.EDITOR_ERROR_TEXT, NotificationLevel.DANGER);
			console.warn(`SidebarComponent.OnSettingsClicked() => ${ErrorUtils.GetMessage(error)}`);
		}
	}

	public OnUserPanelClosed(): void {
		this.IsUserPanelOpen = false;
	}

	public OnUserPanelKeyDown(event: KeyboardEvent): void {
		if (event.key === 'Escape') {
			this.IsUserPanelOpen = false;
		} else {
			// Otra tecla: el panel sigue abierto
		}
	}

	public OnUserPanelToggled(): void {
		this.IsUserPanelOpen = !this.IsUserPanelOpen;
	}

	public OnUsersClicked(): void {
		this.IsEditionPanelOpen = false;

		try {
			// El botón del menú conserva el foco mientras el diálogo oculta la página a los lectores de pantalla: se le quita para que el foco pase al diálogo
			(document.activeElement as HTMLElement).blur();

			this._Dialog.open(UserEditorComponent, {
				ariaLabel: this.USERS_TEXT,
				maxHeight: this.EDITOR_MAX_HEIGHT,
				maxWidth: this.EDITOR_MAX_WIDTH
			});
		} catch (error) {
			this._Notification.Send(this.EDITOR_ERROR_TEXT, NotificationLevel.DANGER);
			console.warn(`SidebarComponent.OnUsersClicked() => ${ErrorUtils.GetMessage(error)}`);
		}
	}

	public async OnVisualizationsClicked(): Promise<void> {
		this.IsEditionPanelOpen = false;

		try {
			// El editor ya se precargó al arrancar la barra: el import se resuelve al momento
			const editorClass: Type<VisualizationEditorComponent> =
				await import('src/app/modules/visualizationEditor/components/visualizationEditor.component').then(
					(editorModule: {
						VisualizationEditorComponent: Type<VisualizationEditorComponent>;
					}): Type<VisualizationEditorComponent> => editorModule.VisualizationEditorComponent
				);

			// El botón del menú conserva el foco mientras el diálogo oculta la página a los lectores de pantalla: se le quita para que el foco pase al diálogo
			(document.activeElement as HTMLElement).blur();

			this._Dialog.open(editorClass, {
				ariaLabel: this.VISUALIZATIONS_TEXT,
				maxHeight: this.EDITOR_MAX_HEIGHT,
				maxWidth: this.EDITOR_MAX_WIDTH
			});
		} catch (error) {
			this._Notification.Send(this.EDITOR_ERROR_TEXT, NotificationLevel.DANGER);
			console.warn(`SidebarComponent.OnVisualizationsClicked() => ${ErrorUtils.GetMessage(error)}`);
		}
	}

	//#endregion SUBSCRIBERS
}
