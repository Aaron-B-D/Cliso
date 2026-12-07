import { LanguageCode } from 'src/app/shared/definitions/language.definitions';
import {
	LAST_BIM_MODEL_CONFIGURATION,
	LAST_BIM_MODEL_USER_ID,
	LOGIN_LANGUAGE
} from 'src/app/shared/definitions/localStorage.definitions';
import { BimModelViewerConfiguration } from 'src/app/shared/models/bimModelViewer/bimModelViewerConfiguration.models';
import { LocalStorageManager } from 'src/app/shared/utils/localStorage/localStorageManager.utils';
import { LoggedUserManager } from 'src/app/shared/utils/session/loggedUserManager.utils';

describe('LocalStorageManager', () => {
	beforeEach(() => {
		window.localStorage.removeItem(LAST_BIM_MODEL_CONFIGURATION);
		window.localStorage.removeItem(LAST_BIM_MODEL_USER_ID);
		window.localStorage.removeItem(LOGIN_LANGUAGE);
	});

	afterEach(() => {
		window.localStorage.removeItem(LAST_BIM_MODEL_CONFIGURATION);
		window.localStorage.removeItem(LAST_BIM_MODEL_USER_ID);
		window.localStorage.removeItem(LOGIN_LANGUAGE);
	});

	describe('idioma del inicio de sesión', () => {
		it('sin nada guardado devuelve null', () => {
			expect(LocalStorageManager.GetLoginLanguage()).toBeNull();
		});

		it('devuelve lo que se guardó', () => {
			LocalStorageManager.SetLoginLanguage(LanguageCode.GL_ES);

			expect(LocalStorageManager.GetLoginLanguage()).toBe(LanguageCode.GL_ES);
		});

		it('un valor guardado que no es un idioma admitido devuelve null', () => {
			window.localStorage.setItem(LOGIN_LANGUAGE, 'fr-FR');

			expect(LocalStorageManager.GetLoginLanguage()).toBeNull();
		});

		it('si el almacenamiento falla al leer, avisa y devuelve null', () => {
			const warnSpy: jasmine.Spy = spyOn(console, 'warn');

			spyOn(Storage.prototype, 'getItem').and.throwError('bloqueado');

			expect(LocalStorageManager.GetLoginLanguage()).toBeNull();
			expect(warnSpy).toHaveBeenCalledTimes(1);
		});

		it('si el almacenamiento falla al guardar, avisa y no lanza el error', () => {
			const warnSpy: jasmine.Spy = spyOn(console, 'warn');

			spyOn(Storage.prototype, 'setItem').and.throwError('cuota superada');

			expect(() => LocalStorageManager.SetLoginLanguage(LanguageCode.ES_ES)).not.toThrow();
			expect(warnSpy).toHaveBeenCalledTimes(1);
		});
	});

	describe('configuración del último modelo BIM', () => {
		it('sin nada guardado devuelve null', () => {
			expect(LocalStorageManager.GetLastBimModelConfiguration()).toBeNull();
		});

		it('guarda y recupera la configuración', () => {
			LocalStorageManager.SetLastBimModelConfiguration(new BimModelViewerConfiguration(7));

			const result: BimModelViewerConfiguration | null = LocalStorageManager.GetLastBimModelConfiguration();

			expect(result).not.toBeNull();
			expect(result?.ModelId).toBe(7);
		});

		it('un JSON que no se puede leer devuelve null y avisa', () => {
			const warnSpy: jasmine.Spy = spyOn(console, 'warn');

			window.localStorage.setItem(LAST_BIM_MODEL_CONFIGURATION, '{no es json');
			window.localStorage.setItem(LAST_BIM_MODEL_USER_ID, String(LoggedUserManager.GetUserId()));

			expect(LocalStorageManager.GetLastBimModelConfiguration()).toBeNull();
			expect(warnSpy).toHaveBeenCalled();
		});

		it('un JSON sin el identificador del modelo devuelve null', () => {
			spyOn(console, 'warn');
			window.localStorage.setItem(LAST_BIM_MODEL_CONFIGURATION, '{}');
			window.localStorage.setItem(LAST_BIM_MODEL_USER_ID, String(LoggedUserManager.GetUserId()));

			expect(LocalStorageManager.GetLastBimModelConfiguration()).toBeNull();
		});

		it('la configuración guardada por otro usuario no se devuelve y se borra', () => {
			LocalStorageManager.SetLastBimModelConfiguration(new BimModelViewerConfiguration(7));
			window.localStorage.setItem(LAST_BIM_MODEL_USER_ID, 'otro-usuario');

			expect(LocalStorageManager.GetLastBimModelConfiguration()).toBeNull();
			expect(window.localStorage.getItem(LAST_BIM_MODEL_CONFIGURATION)).toBeNull();
			expect(window.localStorage.getItem(LAST_BIM_MODEL_USER_ID)).toBeNull();
		});

		it('una configuración sin usuario asociado no se devuelve', () => {
			window.localStorage.setItem(LAST_BIM_MODEL_CONFIGURATION, JSON.stringify(new BimModelViewerConfiguration(7)));

			expect(LocalStorageManager.GetLastBimModelConfiguration()).toBeNull();
		});

		it('guardar la configuración guarda también el usuario de la sesión', () => {
			LocalStorageManager.SetLastBimModelConfiguration(new BimModelViewerConfiguration(7));

			expect(window.localStorage.getItem(LAST_BIM_MODEL_USER_ID)).toBe(String(LoggedUserManager.GetUserId()));
		});

		it('Clear borra la configuración guardada', () => {
			LocalStorageManager.SetLastBimModelConfiguration(new BimModelViewerConfiguration(7));
			LocalStorageManager.ClearLastBimModelConfiguration();

			expect(LocalStorageManager.GetLastBimModelConfiguration()).toBeNull();
			expect(window.localStorage.getItem(LAST_BIM_MODEL_CONFIGURATION)).toBeNull();
		});

		it('Clear sin nada guardado no falla', () => {
			expect(() => LocalStorageManager.ClearLastBimModelConfiguration()).not.toThrow();
		});

		it('si el almacenamiento falla, Clear y Set avisan sin lanzar el error', () => {
			const warnSpy: jasmine.Spy = spyOn(console, 'warn');

			const removeSpy: jasmine.Spy = spyOn(Storage.prototype, 'removeItem').and.throwError('bloqueado');

			spyOn(Storage.prototype, 'setItem').and.throwError('bloqueado');

			expect(() => LocalStorageManager.ClearLastBimModelConfiguration()).not.toThrow();
			expect(() => LocalStorageManager.SetLastBimModelConfiguration(new BimModelViewerConfiguration(1))).not.toThrow();
			expect(warnSpy).toHaveBeenCalledTimes(2);

			// El afterEach también usa removeItem: se restaura antes para que pueda limpiar
			removeSpy.and.callThrough();
		});
	});
});
