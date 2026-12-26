import type { z } from "zod";
import type { ModelChoice, ModelList, ModelSelection } from "../protocol/types";
import type { t3CapabilitiesSchema } from "./t3Schemas";

type T3Provider = z.infer<typeof t3CapabilitiesSchema>["providers"][number];
type ModelOptions = NonNullable<ModelSelection["options"]>;
type T3Model = T3Provider["models"][number];

export type ModelChoicesInput = {
  readonly providers: readonly T3Provider[];
  readonly projectDefault: ModelSelection | null;
  /** What the project's most recent thread runs on. */
  readonly latest: ModelSelection | null;
};

const PROJECT_DEFAULT_ID = "default";

function describeProjectDefault({ instanceId, model }: ModelSelection, providers: readonly T3Provider[]): ModelChoice {
  const listed = providers
    .find((provider) => provider.providerInstanceId === instanceId)
    ?.models.find((candidate) => candidate.id === model);
  return { id: PROJECT_DEFAULT_ID, title: "Project default", detail: listed?.label ?? model, selection: null };
}

/** T3 Code refuses a launch with an option that the model does not have. */
function keepKnownOptions(options: ModelOptions = [], model: T3Model): ModelOptions {
  return options.filter((option) =>
    model.options?.some((known) => known.id === option.id && known.values.includes(option.value)),
  );
}

/**
 * Lists what a new thread can run on. The suggestion comes from this project only: one T3 Code can hold several
 * accounts, and another project's model could belong to the wrong one.
 */
export function listModelChoices({ providers, projectDefault, latest }: ModelChoicesInput): ModelList {
  const choices: ModelChoice[] = projectDefault === null ? [] : [describeProjectDefault(projectDefault, providers)];
  let suggestedId = projectDefault === null ? null : PROJECT_DEFAULT_ID;
  for (const provider of providers) {
    if (provider.constraints.length > 0) continue;
    const { providerInstanceId: instanceId } = provider;
    for (const model of provider.models) {
      const id = `${instanceId}/${model.id}`;
      const isLatest = latest?.instanceId === instanceId && latest.model === model.id;
      if (isLatest) suggestedId ??= id;
      choices.push({
        id,
        title: model.label ?? model.id,
        detail: provider.displayName ?? instanceId,
        selection: {
          instanceId,
          model: model.id,
          ...(isLatest ? { options: keepKnownOptions(latest.options, model) } : {}),
        },
      });
    }
  }
  return { choices, suggestedId };
}
