from .base import *

DEBUG = True

INSTALLED_APPS += ['django_extensions']

# In dev, show SQL queries
LOGGING['loggers']['django.db.backends'] = {
    'level': 'DEBUG',
    'handlers': ['console'],
}