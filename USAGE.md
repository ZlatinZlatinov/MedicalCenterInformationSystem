# Usage

One row per agent session. In Gemini CLI, type `/stats` before you quit and copy the input and output tokens. Copilot shows credits instead of tokens: write those in the credits column. The free tier charges nothing, so record what the session **would cost at the provider's published list price**, and note once below the table which price list you used. Leave the cost empty for rows that only show credits.

| Date       | Tool                            | Input tokens | Output tokens | Credits (if no tokens) | List-price cost |
| ---------- | ------------------------------- | -----------: | ------------: | :--------------------: | --------------: |
| 2026-10-14 | Gemini 3.5 flash lite           |        2,494 |            39 |           —            |           $0.10 |
| 2026-10-14 | Gemini 3.8 flash                |       25,254 |            39 |           —            |           $0.10 |
| 2026-10-27 | Gemini 3.8 flash                |       18,200 |           420 |           —            |           $0.10 |
| 2026-11-29 | Claude Opus 5.5 (Claude Code) ¹ |    5,001,411 |        71,652 |           —            |           $4.77 |
| 2026-11-29 | Claude Opus 5.5 (Claude Code) ² |    2,454,835 |        62,895 |           —            |           $2.78 |
| 2026-11-30 | Claude Opus 5.5 (Claude Code) ³ |    2,987,447 |        56,950 |           —            |           $3.44 |

*Цените за Gemini са изчислени по официалния ценоразпис на Google Gemini API (октомври 2026).*
*Цените за Claude са изчислени по ценоразписа на Anthropic API за Claude Opus 5.5 и Claude Haiku 5.5 (ноември 2026).*

## Бележки

Данните за Claude са от записите на сесиите в Claude Code. Входът е основно кеширан контекст, който се чете отново при всяка заявка.

- ¹ ФАЗА 3 (права в сервизния слой), валидация на входа и последващи корекции.
- ² ФАЗА 4 (функция с модел). Включва и два подагента с Claude Haiku 5.5: 185,429 входни и 11,207 изходни токена, $0.01.
- ³ ФАЗА 5 (MCP сървър). Данните са до момента на записа; последните съобщения след него не са включени.

Разбивка за Claude Opus 5.5:

| Вид токени          | Цена за 1 млн. | ¹ Токени  |    ¹ Общо | ² Токени  |    ² Общо | ³ Токени  |    ³ Общо |
| ------------------- | -------------: | --------: | --------: | --------: | --------: | --------: | --------: |
| Вход без кеш        |          $4.00 |        88 |     $0.00 |        38 |     $0.00 |        44 |     $0.00 |
| Четене от кеш       |          $0.20 | 4,701,762 |     $0.94 | 2,105,031 |     $0.42 | 2,769,022 |     $0.55 |
| Запис в кеш (1 час) |          $8.00 |   299,561 |     $2.40 |   164,337 |     $1.31 |   218,381 |     $1.75 |
| Изход               |         $20.00 |    71,652 |     $1.43 |    51,688 |     $1.03 |    56,950 |     $1.14 |
| **Общо**            |                |           | **$4.77** |           | **$2.77** |           | **$3.44** |

Сборовете са по незакръглените стойности.
