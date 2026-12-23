import type {
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
} from "n8n-workflow";
import {
  NodeApiError,
  NodeConnectionTypes,
  NodeOperationError,
} from "n8n-workflow";
import { easyhookErrorOutput } from "../../shared/EasyhookClient";
import { propertiesFor } from "../../shared/OperationFields";
import { sessions, executeSession } from "./Sessions";

export class EasyhookSession implements INodeType {
  description: INodeTypeDescription = {
    displayName: "Easyhook Session",
    name: "easyhookSession",
    icon: { light: "file:easyhook.svg", dark: "file:easyhook.dark.svg" },
    group: ["transform"],
    version: 1,
    // Visitor and hosted connection tokens must stay out of AI tool arguments.
    usableAsTool: undefined,
    subtitle: '={{$parameter["operation"]}}',
    description:
      "Use visitor and hosted onboarding sessions without an organization key",
    defaults: { name: "Easyhook Session" },
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    properties: [
      {
        displayName: "Resource",
        name: "resource",
        type: "options",
        noDataExpression: true,
        options: [
          { name: "Hosted Onboarding", value: "hosted" },
          { name: "Live Chat Visitor", value: "visitor" },
        ],
        default: "visitor",
      },
      {
        displayName:
          "Session inputs and results may contain secrets. Use expressions from trusted sources and turn off saving execution data.",
        name: "sessionNotice",
        type: "notice",
        default: "",
      },
      ...propertiesFor(sessions, ["hosted", "visitor"]),
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const output: INodeExecutionData[] = [];
    for (const [index] of this.getInputData().entries()) {
      const pairedItem = { item: index };
      try {
        const resource = this.getNodeParameter("resource", index);
        const operation = this.getNodeParameter("operation", index);
        const op = sessions.find(
          (entry) => entry.resource === resource && entry.value === operation,
        );
        if (!op)
          throw new NodeOperationError(
            this.getNode(),
            "Choose a supported session operation",
          );
        output.push({ ...(await executeSession(this, index, op)), pairedItem });
      } catch (error) {
        if (this.continueOnFail())
          output.push({ json: easyhookErrorOutput(error), pairedItem });
        else if (error instanceof NodeApiError)
          throw new NodeApiError(
            this.getNode(),
            { message: error.message },
            {
              itemIndex: index,
              message: error.message,
              httpCode: error.httpCode ?? undefined,
            },
          );
        else
          throw new NodeOperationError(
            this.getNode(),
            error instanceof Error
              ? error.message
              : "Check the session parameters",
            { itemIndex: index },
          );
      }
    }
    return [output];
  }
}
