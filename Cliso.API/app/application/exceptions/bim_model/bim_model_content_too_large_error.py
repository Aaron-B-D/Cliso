from app.application.exceptions.bim_model.bim_model_error import BIMModelError;


class BIMModelContentTooLargeError(BIMModelError):
	"""El fichero que se sube a un modelo BIM supera el tamaño máximo permitido."""
