# Implementation Plan: Relance WhatsApp

**Branch**: `014.3-relance-whatsapp` | **Date**: 2026-12-25 | **Spec**: [spec.md](spec.md)

## Summary

Un écran `/dues/remind` remplace l'ouverture directe de WhatsApp : message FR et AR rédigés par l'API, modifiables à
l'écran, relance notée dans une nouvelle table avant l'ouverture, file de plusieurs membres sur ordinateur.

## Technical Context

Java 25 / Spring Boot 4.1 ; Angular 22 (`admin`) ; PostgreSQL 18. Aucune dépendance nouvelle. Migration
`V022_4__due_reminders.sql` : table ajoutée, l'API N-1 l'ignore (`ON DELETE CASCADE` : elle peut toujours supprimer un
membre). Tests : JUnit/Testcontainers, Vitest, Playwright 390 et 1440 px.

## Constitution Check

| Principe | Vérification | Statut |
|---|---|---|
| II. Mobile et desktop à égalité | Planches `BO-Mobile-Relance` et `BO-PC-Relance` ; E2E des deux formats ; balayage 360–1920 px | ✅ |
| III / VII. Données minimisées | Ni texte, ni nom, ni téléphone enregistrés avec la relance ou au journal ; réponses `no-store` | ✅ |
| IV. Accessible | Champ libellé, `lang` et `dir` du message, focus sur le membre suivant, axe | ✅ |
| V. Rien d'inventé | Numéro de paiement absent : non cité, signalé `[À CONFIRMER]` | ✅ |
| VI. Tracé | Activité `due.reminder.recorded` | ✅ |
| X. Fidèle aux maquettes | Planches lues (version 1798206262-a1f1) ; écarts listés dans la spec | ✅ |

## Project Structure

```text
api/src/main/resources/db/migration/V022_4__due_reminders.sql
api/src/main/java/mr/cjd/site/members/domain/{DueReminder,DueReminderService,DueMessages}.java
api/src/main/java/mr/cjd/site/members/infra/DueReminderRepository.java
api/src/main/java/mr/cjd/site/members/web/DueReminderController.java
web/projects/admin/src/app/pages/dues/reminder-page.{ts,html,spec.ts}
web/e2e/dues-reminder.spec.ts
```
