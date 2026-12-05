import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConsultationTemplateEditorPage } from "./ConsultationTemplateEditorPage";
import type { LoadedTemplate } from "@/src/services/consultations";

const api = vi.hoisted(() => ({
  list: vi.fn(),
  system: vi.fn(),
  copy: vi.fn(),
  save: vi.fn(),
  makeDefault: vi.fn(),
  archive: vi.fn(),
  restore: vi.fn(),
  remove: vi.fn(),
  restoreSystem: vi.fn(),
}));

const fixtures = vi.hoisted(() => {
  const now = "2026-09-04T04:00:00Z";
  const make = (personal: boolean): LoadedTemplate => {
    const id = personal ? "personal-sports" : "system-initial";
    return {
      template: {
        id,
        professional_id: personal ? "owner" : null,
        template_key: id,
        name: personal
          ? "Consulta inicial deportiva"
          : "Entrevista inicial Nuthrick",
        description: personal
          ? "Evaluación de actividad y rendimiento."
          : "Entrevista clínico-nutricional base.",
        estimated_duration_minutes: personal ? 60 : 45,
        display_order: personal ? 1 : 0,
        consultation_type: "initial",
        version: personal ? 1 : 3,
        source_template_id: personal ? "system-initial" : null,
        is_system: !personal,
        is_default: false,
        is_active: true,
        prenatal_optional_measurements: null,
        created_at: now,
        updated_at: now,
      },
      sections: [
        {
          id: `${id}-training`,
          template_id: id,
          section_key: "training",
          title: "Entrenamiento",
          description: "Conoce la rutina habitual.",
          display_order: 0,
          is_active: true,
          created_at: now,
          updated_at: now,
        },
        {
          id: `${id}-closure`,
          template_id: id,
          section_key: "closure",
          title: "Cierre",
          description: "Acuerdos.",
          display_order: 1,
          is_active: true,
          created_at: now,
          updated_at: now,
        },
      ],
      questions: [
        {
          id: `${id}-days`,
          section_id: `${id}-training`,
          question_key: "training_days",
          label: "¿Cuántos días entrenas por semana?",
          help_text: null,
          question_type: "number",
          response_area: "patient_reported",
          is_required: false,
          display_order: 0,
          is_active: true,
          configuration: {},
          visibility_condition: null,
          created_at: now,
          updated_at: now,
        },
      ],
    };
  };
  return { personal: make(true), system: make(false) };
});

vi.mock("@/src/services/consultations", () => ({
  canonicalSystemTemplateKeys: { initial: "system-initial", follow_up: "system-follow-up" },
  listAvailableTemplates: api.list,
  loadSystemTemplate: api.system,
  createPersonalTemplateCopy: api.copy,
  saveTemplate: api.save,
  setDefaultTemplate: api.makeDefault,
  archiveTemplate: api.archive,
  restoreTemplate: api.restore,
  deleteTemplate: api.remove,
  restoreSystemTemplate: api.restoreSystem,
}));

function mount() {
  return render(
    <MemoryRouter initialEntries={["/app/consultation-templates/initial"]}>
      <Routes>
        <Route
          path="/app/consultation-templates/:consultationType"
          element={<ConsultationTemplateEditorPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

async function openPersonalOverview() {
  fireEvent.click(await screen.findByRole("button", { name: "Continuar" }));
  const base = screen.queryByRole("button", { name: "Consulta exploratoria" });
  const family = base ?? await screen.findByRole("button", { name: "Consulta inicial deportiva" });
  fireEvent.click(family);
  const name = base ? /Consulta inicial deportiva.*min/ : /Versión completa.*min/;
  fireEvent.click(await screen.findByRole("button", { name }));
}

beforeEach(() => {
  vi.clearAllMocks();
  fixtures.personal.template.is_default = false;
  fixtures.personal.template.is_active = true;
  api.list.mockResolvedValue([
    structuredClone(fixtures.personal),
    structuredClone(fixtures.system),
  ]);
  api.system.mockResolvedValue(structuredClone(fixtures.system));
  api.copy.mockResolvedValue(structuredClone(fixtures.personal));
  api.save.mockImplementation(async (loaded: LoadedTemplate) => ({
    ...structuredClone(loaded),
    template: {
      ...structuredClone(loaded.template),
      version: loaded.template.version + 1,
      updated_at: "2026-09-04T05:00:00Z",
    },
  }));
  api.makeDefault.mockResolvedValue(undefined);
  api.archive.mockResolvedValue(undefined);
  api.restore.mockResolvedValue(undefined);
  api.remove.mockResolvedValue(undefined);
  api.restoreSystem.mockResolvedValue(undefined);
});

describe("catálogo profesional de plantillas", () => {
  it("configures optional prenatal measurements on an ordinary personal design", async () => {
    mount();
    await openPersonalOverview();
    fireEvent.click(await screen.findByRole("button", { name: "Personalizar diseño" }));
    const enable = screen.getByLabelText("Abrir el espacio de mediciones prenatales con este diseño");
    expect(enable).not.toBeChecked();
    fireEvent.click(enable);
    fireEvent.click(screen.getByLabelText("Presión arterial"));
    fireEvent.click(screen.getByRole("button", { name: "Subir Edema" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith(expect.anything(), ["edema", "arm", "previous_weight"]));
  });

  it("guides the editor through sections and back to the complete design", async () => {
    mount();
    await openPersonalOverview();
    fireEvent.click(
      await screen.findByRole("button", { name: "Personalizar diseño" }),
    );
    expect(screen.getByText("Sección 1 de 2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Siguiente sección" }));
    expect(screen.getByText("Sección 2 de 2")).toBeInTheDocument();
    expect(screen.getByLabelText("Título de sección")).toHaveValue("Cierre");
    fireEvent.click(screen.getByRole("button", { name: "Ver diseño completo" }));
    expect(screen.getByRole("region", { name: "Tu diseño de entrevista" })).toBeInTheDocument();
  });
  it("starts with the real section flow and opens the same question component in preview", async () => {
    mount();
    await openPersonalOverview();
    expect(
      await screen.findByRole("heading", { name: "Diseño de entrevista" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Tu diseño de entrevista" }),
    ).toHaveTextContent("2 secciones · 1 preguntas");
    expect(screen.queryByLabelText("Nombre")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Vista previa" }));
    expect(screen.getByText(/Vista previa del diseño: utiliza respuestas de ejemplo/)).toBeInTheDocument();
    fireEvent.change(
      screen.getByLabelText("¿Cuántos días entrenas por semana?"),
      { target: { value: "3" } },
    );
    expect(api.save).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Volver al diseño completo" }),
    );
    expect(
      screen.getByRole("region", { name: "Tu diseño de entrevista" }),
    ).toBeInTheDocument();
  });
  it.each(["objectives", "treatment_objective", "next_objectives"])("protects %s and its containing section", async (objectiveKey) => {
    const data = structuredClone(fixtures.personal);
    data.questions[0] = {
      ...data.questions[0],
      question_key: objectiveKey,
      label: "Objetivos acordados",
      response_area: "professional_assessment",
      question_type: "repeatable_group",
      configuration: {
        fields: [{ key: "objetivo", label: "Objetivo", type: "text" }],
      },
    };
    api.list.mockResolvedValue([data]);
    mount();
    await openPersonalOverview();
    fireEvent.click(
      await screen.findByRole("button", { name: "Personalizar diseño" }),
    );
    fireEvent.click(screen.getByText("1. Objetivos acordados"));
    expect(screen.getByLabelText("Sección activa")).toBeDisabled();
    expect(screen.getByLabelText("Activa")).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Quitar pregunta 1" }),
    ).toBeDisabled();
    expect(screen.getByLabelText("Tipo de respuesta")).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Pregunta"), {
      target: { value: "¿Qué acordamos hoy?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(api.save).toHaveBeenCalled());
    expect(api.save.mock.calls[0][0].questions[0]).toMatchObject({
      question_key: objectiveKey,
      label: "¿Qué acordamos hoy?",
      question_type: "repeatable_group",
    });
  });
  it("restores recommended design only after confirmation", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    mount();
    await openPersonalOverview();
    fireEvent.click(
      await screen.findByRole("button", { name: "Personalizar diseño" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Restaurar diseño recomendado" }),
    );
    expect(api.restoreSystem).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    fireEvent.click(
      screen.getByRole("button", { name: "Restaurar diseño recomendado" }),
    );
    await waitFor(() =>
      expect(api.restoreSystem).toHaveBeenCalledWith("initial"),
    );
  });
  it("edits metadata and ordered content, then saves the personal template", async () => {
    mount();
    await openPersonalOverview();
    fireEvent.click(
      await screen.findByRole("button", { name: "Personalizar diseño" }),
    );

    fireEvent.change(screen.getByLabelText("Nombre"), {
      target: { value: "Consulta deportiva personalizada" },
    });
    fireEvent.change(
      screen.getByLabelText("Duración aproximada en minutos · opcional"),
      { target: { value: "75" } },
    );
    fireEvent.change(screen.getByLabelText(/^Descripción · opcional/), {
      target: { value: "Rendimiento, entrenamiento y recuperación." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Bajar sección" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(api.save).toHaveBeenCalledOnce());
    const saved = api.save.mock.calls[0][0] as LoadedTemplate;
    expect(saved.template).toMatchObject({
      id: "personal-sports",
      name: "Consulta deportiva personalizada",
      description: "Rendimiento, entrenamiento y recuperación.",
      estimated_duration_minutes: 75,
    });
    expect(saved.sections.map((section) => section.title)).toEqual([
      "Cierre",
      "Entrenamiento",
    ]);
  });

  it("supports default and starts a private duplicate draft", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mount();
    await openPersonalOverview();
    fireEvent.click(
      await screen.findByRole("button", { name: "Personalizar diseño" }),
    );
    await screen.findByRole("button", { name: "Hacer predeterminado" });

    fireEvent.click(
      screen.getByRole("button", { name: "Hacer predeterminado" }),
    );
    await waitFor(() =>
      expect(api.makeDefault).toHaveBeenCalledWith("personal-sports"),
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Personalizar diseño" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Duplicar diseño" }));
    expect(screen.getByText(/Borrador de copia/)).toBeInTheDocument();
    expect(api.copy).not.toHaveBeenCalled();
  });

  it("archives and deletes personal designs", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mount();
    await openPersonalOverview();
    fireEvent.click(screen.getByRole("button", { name: "Personalizar diseño" }));
    fireEvent.click(screen.getByRole("button", { name: "Archivar" }));
    await waitFor(() =>
      expect(api.archive).toHaveBeenCalledWith("personal-sports"),
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Personalizar diseño" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    await waitFor(() =>
      expect(api.remove).toHaveBeenCalledWith("personal-sports"),
    );
  });

  it("removes a question from a personal template before saving", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mount();
    await openPersonalOverview();
    fireEvent.click(
      await screen.findByRole("button", { name: "Personalizar diseño" }),
    );
    await screen.findByRole("button", { name: "Quitar pregunta 1" });

    fireEvent.click(screen.getByRole("button", { name: "Quitar pregunta 1" }));
    expect(
      screen.queryByLabelText("¿Cuántos días entrenas por semana?"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(api.save).toHaveBeenCalledOnce());
    const saved = api.save.mock.calls[0][0] as LoadedTemplate;
    expect(saved.questions).toHaveLength(0);
  });
});
