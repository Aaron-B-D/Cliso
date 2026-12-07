import { LanguageCode } from 'src/app/shared/definitions/language.definitions';
import { VisualizationListItem } from 'src/app/shared/definitions/visualization.definitions';
import { Visualization } from 'src/app/shared/models/visualization/visualization.models';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { VisualizationListUtils } from 'src/app/shared/utils/visualization/visualizationList.utils';

describe('VisualizationListUtils.CreateItem', () => {
	const originalLang: string = document.documentElement.lang;
	const originalTitle: string = document.title;

	beforeEach(() => {
		LanguageManager.SetLanguage(LanguageCode.ES_ES);
	});

	afterEach(() => {
		LanguageManager.SetLanguage(LanguageCode.ES_ES);
		document.documentElement.lang = originalLang;
		document.title = originalTitle;
	});

	it('una visualización pública lleva el icono y el texto de compartida', () => {
		const visualization: Visualization = new Visualization(1, 1, 1, 'A', '', '', true, null);
		const item: VisualizationListItem = VisualizationListUtils.CreateItem(visualization, 0);

		expect(item.IconText).toBe('Pública');
		expect(item.IconUrl).toContain('share');
		expect(item.Visualization).toBe(visualization);
	});

	it('una visualización privada lleva el icono y el texto de privada', () => {
		const visualization: Visualization = new Visualization(1, 1, 1, 'A', '', '', false, null);
		const item: VisualizationListItem = VisualizationListUtils.CreateItem(visualization, 0);

		expect(item.IconText).toBe('Privada');
		expect(item.IconUrl).toContain('lock');
	});

	it('el texto sigue el idioma actual', () => {
		LanguageManager.SetLanguage(LanguageCode.EN_GB);

		const visualization: Visualization = new Visualization(1, 1, 1, 'A', '', '', true, null);

		expect(VisualizationListUtils.CreateItem(visualization, 0).IconText).toBe('Public');
	});

	it('está seleccionada solo si su identificador coincide con el seleccionado', () => {
		const visualization: Visualization = new Visualization(3, 1, 1, 'A', '', '', false, null);

		expect(VisualizationListUtils.CreateItem(visualization, 3).IsSelected).toBeTrue();
		expect(VisualizationListUtils.CreateItem(visualization, 4).IsSelected).toBeFalse();
	});
});
