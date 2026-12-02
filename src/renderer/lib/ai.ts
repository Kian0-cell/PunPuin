type aiData = {
    role: "system" | "user" | "assistant";
    content: {
        text: string;
        img?: string;
    };
};

type chatgptm = {
    role: "system" | "user" | "assistant";
    content:
        | string
        | [
              { type: "text"; text: string },
              { type: "image_url"; image_url: { url: string } },
          ];
};

function toChatgptm(data: aiData): chatgptm {
    const { role, content } = data;
    if (content.img) {
        return {
            role,
            content: [
                { type: "text", text: content.text },
                { type: "image_url", image_url: { url: content.img } },
            ],
        };
    }
    return {
        role,
        content: content.text,
    };
}

function runAI(
    message: aiData[],
    x: {
        config: Record<string, unknown>;
        url: string;
        key: string;
        model: string;
    },
) {
    const m: { messages: chatgptm[]; stream: boolean } & Record<
        string,
        unknown
    > = {
        messages: message.map(toChatgptm),
        stream: true,
    };
    for (const i in x.config) {
        m[i] = x.config[i];
    }
    if (x.model) m.model = x.model;
    let resultText = "";
    let streamFun: (text: string, end: boolean) => void = () => {};

    const abortController = new AbortController();
    const { promise, resolve, reject } = Promise.withResolvers<string>();

    function parse(text: string) {
        let res = "";
        try {
            const data = JSON.parse(text);
            res =
                data.message?.content ||
                data.choices?.[0]?.message?.content ||
                data.choices?.[0]?.delta?.content ||
                "";
        } catch {}
        if (res) {
            resultText += res;
            streamFun(resultText, false);
        }
    }

    (async () => {
        try {
            let url = x.url;
            if (x.url.replace(/\/$/, "").endsWith("v1/chat/completions")) {
                url = x.url;
            } else {
                url = new URL("chat/completions", x.url).toString();
            }

            const res = await fetch(url, {
                method: "POST",
                headers: {
                    authorization: `Bearer ${x.key}`,
                    "content-type": "application/json",
                },
                signal: abortController.signal,
                body: JSON.stringify(m),
            });

            if (!res.ok) {
                throw new Error(`HTTP ${res.status}: ${res.statusText}`);
            }

            if (!res.body) {
                streamFun(resultText, true);
                resolve(resultText);
                return;
            }

            const reader = res.body.getReader();
            const textDecoder = new TextDecoder();
            let lineBuffer = "";

            const handleLine = (rawLine: string): boolean => {
                const trimmed = rawLine.trim();
                if (!trimmed) return false;
                const payload = trimmed.startsWith("data:")
                    ? trimmed.slice(5).trim()
                    : trimmed;
                if (!payload) return false;
                if (payload === "[DONE]") return true;
                parse(payload);
                return false;
            };

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                lineBuffer += textDecoder.decode(value, { stream: true });
                const lines = lineBuffer.split(/\r?\n/);
                lineBuffer = lines.pop() ?? "";
                for (const line of lines) {
                    if (handleLine(line)) {
                        abortController.abort();
                        streamFun(resultText, true);
                        resolve(resultText);
                        return;
                    }
                }
            }

            lineBuffer += textDecoder.decode();
            if (lineBuffer.trim()) {
                handleLine(lineBuffer);
            }
            streamFun(resultText, true);
            resolve(resultText);
        } catch (err) {
            if (
                abortController.signal.aborted ||
                (err instanceof Error && err.name === "AbortError")
            ) {
                streamFun(resultText, true);
                resolve(resultText);
                return;
            }
            streamFun(resultText, true);
            reject(err);
        }
    })();

    return {
        text: promise,
        stream: (f: typeof streamFun) => {
            streamFun = f;
        },
        stop: () => {
            abortController.abort();
        },
    };
}

export type { aiData };
export { runAI };
