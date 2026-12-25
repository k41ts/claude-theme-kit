// Shakes the terminal in short bursts while Claude waits for an answer.
// The mod is the clock: for each frame it paints a few cells near the bottom left in a color that
// says which frame it is. Do not use Time here: with it, the terminal redraws without a pause,
// also when nothing moves, and that keeps the graphics card busy.
Texture2D shaderTexture;
SamplerState samplerState;
cbuffer PixelShaderSettings { float Time; float Scale; float2 Resolution; float4 Background; };

float hash(float n) { return frac(sin(n * 91.345) * 47453.545); }

// The mod's cells: green is always 29, blue counts the frame and red the round, both in steps of two.
bool isMarker(float4 c)
{
    float3 v = c.rgb * 255;
    return c.a > 0.95 && abs(v.g - 29) < 0.6 && v.r < 17 && v.b > 63 && v.b < 134;
}

float4 findMarker()
{
    // It sits under the prompt, wherever that is on screen.
    float x = 50 * Scale;
    [loop] for (float y = Resolution.y - 3; y > 0; y -= 9)
    {
        float4 c = shaderTexture.Load(int3(x, y, 0));
        if (isMarker(c)) return c;
    }
    return 0;
}

// "MENUNGGU JAWABAN ANDA", five dots wide and seven high: rows 0-3 in x, rows 4-6 in y.
static const int COUNT = 21;
static const uint2 LETTERS[COUNT] = {
    uint2(710513, 17969),
    uint2(999967, 32272),
    uint2(710449, 17971),
    uint2(575025, 14897),
    uint2(710449, 17971),
    uint2(770606, 14897),
    uint2(770606, 14897),
    uint2(575025, 14897),
    uint2(0, 0),
    uint2(67655, 12866),
    uint2(1033774, 17969),
    uint2(706097, 18293),
    uint2(1033774, 17969),
    uint2(1001022, 31281),
    uint2(1033774, 17969),
    uint2(710449, 17971),
    uint2(0, 0),
    uint2(1033774, 17969),
    uint2(710449, 17971),
    uint2(575038, 31281),
    uint2(1033774, 17969)
};

bool isLetter(float2 p, float size)
{
    float2 cell = floor((p - (Resolution - float2(COUNT * 6 - 1, 7) * size) / 2) / size);
    if (cell.x < 0 || cell.y < 0 || cell.y > 6 || cell.x >= COUNT * 6) return false;
    uint column = (uint)cell.x % 6, row = (uint)cell.y;
    if (column == 5) return false;
    uint2 letter = LETTERS[(uint)cell.x / 6];
    uint bits = row < 4 ? letter.x >> (5 * row) : letter.y >> (5 * (row - 4));
    return (bits >> (4 - column)) & 1;
}

float4 main(float4 pos : SV_POSITION, float2 tex : TEXCOORD) : SV_TARGET
{
    float4 plain = shaderTexture.Sample(samplerState, tex);
    bool isHere = isMarker(plain); // never seen
    if (isHere) plain = 0;
    float4 marker = findMarker();
    [branch] if (marker.a == 0) return plain;

    // Frames 0-30: glitch, red with the words, glitch. Frames 31-34: the small shake in between.
    float frame = round((marker.b * 255 - 64) / 2);
    bool isRed = frame >= 6 && frame < 28;
    float power = frame > 30 ? 0.6 : (frame < 8 || frame > 25 ? 1 : 0.12);
    float step = frame + 40 * round((marker.r * 255 - 2) / 2);
    float band = floor(pos.y / (Scale * (10 + 34 * hash(step))));
    float pick = hash(band + step * 7.3);
    float shift = pick > 0.62 ? (hash(band * 3.1 + step) - 0.5) * 0.09 * power : 0;
    float split = (0.0012 + 0.0035 * hash(step + 4)) * power;
    float2 uv = float2(tex.x + shift, tex.y);
    bool isHidden = isHere || isMarker(shaderTexture.Sample(samplerState, uv));
    if (isHidden && !isRed) return 0;

    float4 mid = shaderTexture.Sample(samplerState, uv);
    float4 left = shaderTexture.Sample(samplerState, uv - float2(split, 0));
    float4 right = shaderTexture.Sample(samplerState, uv + float2(split, 0));
    float4 c = float4(left.r, mid.g, right.b, max(mid.a, max(left.a, right.a)));

    // A few torn strips of green static.
    float strip = hash(floor(pos.y / (3 * Scale)) + step * 13);
    float dots = hash(floor(pos.x / (6 * Scale)) + floor(pos.y / (3 * Scale)) * 57 + step);
    float from = hash(floor(pos.y / (3 * Scale)) * 5 + step), len = 0.08 + 0.3 * hash(from * 9 + step);
    if (strip > 0.96 && dots > 0.35 && tex.x > from && tex.x < from + len) c = lerp(c, float4(0.1, 0.75, 0.3, 1), 0.5 * power);
    if (!isRed) return c;

    // The rain is behind this layer, so a dark red sheet goes over it.
    float light = isHidden ? 0 : max(c.r, max(c.g, c.b));
    float lines = fmod(pos.y, 4 * Scale) < 2 * Scale ? 1 : 0.8;
    float4 red = float4(float3(0.16, 0.005, 0.01) * lines + float3(0.75, 0.06, 0.08) * light, 0.94);
    float size = max(2, floor(Resolution.x * 0.62 / (COUNT * 6)));
    float2 p = pos.xy + float2(shift * Resolution.x, 0);
    if (abs(p.y - Resolution.y / 2) < size * 7.5) red.rgb = float3(0.3, 0, 0.015) * lines;
    if (isLetter(p + float2(size * 0.5, 0), size)) red = float4(0.55, 0, 0.1, 1);
    if (isLetter(p, size)) red = float4(1, 0.86, 0.84, 1);
    return red;
}
