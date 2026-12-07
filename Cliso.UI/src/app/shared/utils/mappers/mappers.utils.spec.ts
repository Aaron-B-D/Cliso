import { ApplicationSettingsParameter } from 'src/app/shared/definitions/applicationSettings.definitions';
import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import {
	BimModelDto,
	SessionDto,
	UserCreationDto,
	UserDto,
	UserModificationDto
} from 'src/app/shared/definitions/dtos.definitions';
import { LanguageCode } from 'src/app/shared/definitions/language.definitions';
import { Permission, UserRole } from 'src/app/shared/definitions/user.definitions';
import { ApplicationSettingsParameterBase } from 'src/app/shared/models/applicationSettings/applicationSettingsParameterBase.models';
import { BimModel } from 'src/app/shared/models/bimModel/bimModel.models';
import { Session } from 'src/app/shared/models/session/session.models';
import { User } from 'src/app/shared/models/user/user.models';
import { ApplicationSettingsMapper } from 'src/app/shared/utils/mappers/applicationSettingsMapper.utils';
import { BimModelMapper } from 'src/app/shared/utils/mappers/bimModelMapper.utils';
import { SessionMapper } from 'src/app/shared/utils/mappers/sessionMapper.utils';
import { UserMapper } from 'src/app/shared/utils/mappers/userMapper.utils';

describe('ApplicationSettingsMapper.ToModel', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	it('crea el parámetro de idioma con sus valores', () => {
		const result: ApplicationSettingsParameterBase | null = ApplicationSettingsMapper.ToModel({
			type: 'LANGUAGE',
			default_value: 'es-ES',
			value: 'en-GB'
		});

		expect(result?.Parameter).toBe(ApplicationSettingsParameter.LANGUAGE);
		expect(result?.DefaultValue).toBe('es-ES');
		expect(result?.GetValue()).toBe(LanguageCode.EN_GB);
	});

	it('crea una clase distinta por cada parámetro conocido', () => {
		const types: ApplicationSettingsParameter[] = Object.values(ApplicationSettingsParameter);

		for (const type of types) {
			const result: ApplicationSettingsParameterBase | null = ApplicationSettingsMapper.ToModel({
				type: type,
				default_value: '10000',
				value: '10000'
			});

			expect(result?.Parameter).toBe(type);
		}
	});

	it('devuelve null y avisa si el parámetro no existe', () => {
		const result: ApplicationSettingsParameterBase | null = ApplicationSettingsMapper.ToModel({
			type: 'NO_EXISTE',
			default_value: '',
			value: ''
		});

		expect(result).toBeNull();
		expect(console.warn).toHaveBeenCalledTimes(1);
	});

	it('distingue mayúsculas y minúsculas en el tipo y no admite un tipo vacío', () => {
		expect(ApplicationSettingsMapper.ToModel({ type: 'language', default_value: '', value: '' })).toBeNull();
		expect(ApplicationSettingsMapper.ToModel({ type: '', default_value: '', value: '' })).toBeNull();
	});
});

describe('BimModelMapper', () => {
	describe('ToModel', () => {
		it('copia cada campo del DTO', () => {
			const dto: BimModelDto = {
				id: 4,
				name: 'Torre',
				description: 'Desc',
				observations: 'Obs',
				file_name: 'torre.ifc',
				creation_date: '2026-01-01T10:00:00',
				file_size: 2048
			};
			const model: BimModel = BimModelMapper.ToModel(dto);

			expect(model.Equals(new BimModel(4, 'Torre', 'Desc', 'Obs', 'torre.ifc', 2048))).toBeTrue();
		});

		it('convierte los nulos en identificador, nombre de fichero y tamaño sin definir', () => {
			const dto: BimModelDto = {
				id: null,
				name: 'Nuevo',
				description: '',
				observations: '',
				file_name: null,
				creation_date: null,
				file_size: null
			};
			const model: BimModel = BimModelMapper.ToModel(dto);

			expect(model.Id).toBe(ID_NUMERIC_UNDEFINED);
			expect(model.FileName).toBe(STRING_UNDEFINED);
			expect(model.FileSize).toBe(0);
		});

		it('conserva el identificador 0 y el tamaño 0 (no son nulos)', () => {
			const dto: BimModelDto = {
				id: 0,
				name: 'A',
				description: '',
				observations: '',
				file_name: '',
				creation_date: null,
				file_size: 0
			};
			const model: BimModel = BimModelMapper.ToModel(dto);

			expect(model.Id).toBe(0);
			expect(model.FileSize).toBe(0);
		});
	});

	describe('ToDto', () => {
		it('copia cada campo del modelo', () => {
			const dto: BimModelDto = BimModelMapper.ToDto(new BimModel(4, 'Torre', 'Desc', 'Obs', 'torre.ifc', 2048));

			expect(dto.id).toBe(4);
			expect(dto.name).toBe('Torre');
			expect(dto.description).toBe('Desc');
			expect(dto.observations).toBe('Obs');
			expect(dto.file_name).toBe('torre.ifc');
			expect(dto.file_size).toBe(2048);
		});

		it('convierte lo sin definir en null y no envía la fecha de creación', () => {
			const dto: BimModelDto = BimModelMapper.ToDto(new BimModel(ID_NUMERIC_UNDEFINED, 'Nuevo', '', '', STRING_UNDEFINED, 0));

			expect(dto.id).toBeNull();
			expect(dto.file_name).toBeNull();
			expect(dto.creation_date).toBeNull();
		});

		it('ToModel(ToDto(x)) devuelve un modelo igual', () => {
			const model: BimModel = new BimModel(8, 'Puente', 'D', 'O', 'puente.ifc', 99);

			expect(BimModelMapper.ToModel(BimModelMapper.ToDto(model)).Equals(model)).toBeTrue();
		});
	});
});

describe('UserMapper', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	describe('ToRole', () => {
		it('reconoce cada rol', () => {
			expect(UserMapper.ToRole('ADMIN')).toBe(UserRole.ADMIN);
			expect(UserMapper.ToRole('OPERATOR')).toBe(UserRole.OPERATOR);
			expect(UserMapper.ToRole('VIEWER')).toBe(UserRole.VIEWER);
		});

		it('recurre al rol de menos privilegios y avisa con un rol desconocido', () => {
			expect(UserMapper.ToRole('SUPERUSER')).toBe(UserRole.VIEWER);
			expect(console.warn).toHaveBeenCalledTimes(1);
		});

		it('distingue mayúsculas y minúsculas y no admite un texto vacío', () => {
			expect(UserMapper.ToRole('admin')).toBe(UserRole.VIEWER);
			expect(UserMapper.ToRole('')).toBe(UserRole.VIEWER);
		});
	});

	describe('ToModel', () => {
		it('copia cada campo del DTO', () => {
			const dto: UserDto = { id: 2, nick: 'ana', name: 'Ana', surname: 'Pérez', role: 'OPERATOR', active: false };
			const user: User = UserMapper.ToModel(dto);

			expect(user.Id).toBe(2);
			expect(user.Nick).toBe('ana');
			expect(user.Name).toBe('Ana');
			expect(user.Surname).toBe('Pérez');
			expect(user.Role).toBe(UserRole.OPERATOR);
			expect(user.Active).toBeFalse();
		});

		it('un rol desconocido se convierte en VIEWER', () => {
			const dto: UserDto = { id: 2, nick: 'x', name: '', surname: '', role: 'XXX', active: true };

			expect(UserMapper.ToModel(dto).Role).toBe(UserRole.VIEWER);
		});
	});

	describe('ToCreationDto', () => {
		it('lleva los datos del usuario y la contraseña, sin identificador ni estado', () => {
			const user: User = new User(ID_NUMERIC_UNDEFINED, 'ana', 'Ana', 'Pérez', UserRole.ADMIN, true);
			const dto: UserCreationDto = UserMapper.ToCreationDto(user, 'Secreta1!');

			expect(dto).toEqual({ nick: 'ana', name: 'Ana', surname: 'Pérez', role: 'ADMIN', password: 'Secreta1!' });
		});
	});

	describe('ToModificationDto', () => {
		it('lleva la contraseña nueva si se cambia', () => {
			const user: User = new User(1, 'ana', 'Ana', 'Pérez', UserRole.VIEWER, true);
			const dto: UserModificationDto = UserMapper.ToModificationDto(user, 'Nueva1!');

			expect(dto.password).toBe('Nueva1!');
			expect(dto.role).toBe('VIEWER');
		});

		it('lleva la contraseña null si no se cambia', () => {
			const user: User = new User(1, 'ana', 'Ana', 'Pérez', UserRole.VIEWER, true);

			expect(UserMapper.ToModificationDto(user, null).password).toBeNull();
		});
	});
});

describe('SessionMapper.ToModel', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	it('copia los datos y convierte rol y permisos', () => {
		const dto: SessionDto = { user_id: 3, nick: 'ana', role: 'ADMIN', permissions: ['USERS_MANAGE', 'BIM_MODELS_READ'] };
		const session: Session = SessionMapper.ToModel(dto);

		expect(session.UserId).toBe(3);
		expect(session.Nick).toBe('ana');
		expect(session.Role).toBe(UserRole.ADMIN);
		expect(session.Permissions).toEqual([Permission.USERS_MANAGE, Permission.BIM_MODELS_READ]);
	});

	it('admite una lista de permisos vacía', () => {
		const dto: SessionDto = { user_id: 3, nick: 'ana', role: 'VIEWER', permissions: [] };

		expect(SessionMapper.ToModel(dto).Permissions).toEqual([]);
	});

	it('descarta los permisos desconocidos y avisa de cada uno', () => {
		const dto: SessionDto = {
			user_id: 3,
			nick: 'ana',
			role: 'VIEWER',
			permissions: ['BIM_MODELS_READ', 'VOLAR', 'bim_models_read']
		};
		const session: Session = SessionMapper.ToModel(dto);

		expect(session.Permissions).toEqual([Permission.BIM_MODELS_READ]);
		expect(console.warn).toHaveBeenCalledTimes(2);
	});

	it('mantiene los permisos repetidos tal como llegan', () => {
		const dto: SessionDto = { user_id: 3, nick: 'ana', role: 'VIEWER', permissions: ['BIM_MODELS_READ', 'BIM_MODELS_READ'] };

		expect(SessionMapper.ToModel(dto).Permissions.length).toBe(2);
	});

	it('un rol desconocido se convierte en VIEWER', () => {
		const dto: SessionDto = { user_id: 3, nick: 'ana', role: 'ROOT', permissions: [] };

		expect(SessionMapper.ToModel(dto).Role).toBe(UserRole.VIEWER);
	});
});
