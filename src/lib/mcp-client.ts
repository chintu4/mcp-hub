const result = (directRpc.result ?? null) as R | null;
          const initProtocol =
            method === "initialize" && result && typeof result === "object"
              ? (result as { protocolVersion?: unknown }).protocolVersion
              : undefined;
          if (typeof initProtocol === "string") {
            negotiatedProtocolVersion = initProtocol;
          }
          return result;
        }
      }

      const rpc = (await waitPromise) as JsonRpcResponse<R>;
      if (rpc.error) {
        throw new Error(`MCP Error ${rpc.error.code}: ${rpc.error.message}`);
      }
      const result = (rpc.result ?? null) as R | null;
      const initProtocol =
        method === "initialize" && result && typeof result === "object"
          ? (result as { protocolVersion?: unknown }).protocolVersion
          : undefined;
      if (typeof initProtocol === "string") {
        negotiatedProtocolVersion = initProtocol;
      }
      return result;
