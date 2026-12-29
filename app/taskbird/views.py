from django.http import HttpResponseRedirect, JsonResponse
from django.shortcuts import render
from django.contrib import auth
from django.contrib.auth.decorators import login_required

import yaml
import os
from . import settings


def index(request):
    return render(request, "index.html", {})


def siteIndex(request):
    return render(request, "site/index.html", {})


def siteFeatures(request):
    file_path = os.path.join(settings.BASE_STATIC_PATH, 'content/features.yaml')
    features = yaml.safe_load(open(file_path, 'r'))
    return render(request, "site/features.html", {'features': features})


def siteAbout(request):
    return render(request, "site/about.html", {})


def siteContact(request):
    return render(request, "site/contact.html", {})


def login(request):
    if request.user.is_authenticated:
        return HttpResponseRedirect("/v2/")

    return render(request, "site/login.html", {})


# Django's LogoutView only accepts POST, but the Angular app logs out with a link
def logout(request):
    auth.logout(request)
    return HttpResponseRedirect("/")


@login_required
def appIndex(request):
    return HttpResponseRedirect("/v2/")

