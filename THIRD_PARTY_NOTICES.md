# Зависимости и ресурсы

Собственный C#, HTML, CSS и JavaScript проекта распространяется под MIT. Приведённые ниже компоненты сохраняют свои условия.

## NAudio 1.10.0

- Автор — Mark Heath и участники NAudio.
- Лицензия MIT. Полный текст включён в [licenses/NAudio-LICENSE.txt](licenses/NAudio-LICENSE.txt).
- Сборка загружает оригинальный NuGet-пакет, проверяет SHA-256 и встраивает `lib/net35/NAudio.dll` в EXE.
- Файл лицензии также встроен в EXE и доступен в справке приложения.

[Исходники NAudio](https://github.com/naudio/NAudio), [пакет 1.10.0](https://www.nuget.org/packages/NAudio/1.10.0)

## UnifrakturMaguntia

- Авторы — j. 'mach' wust и Peter Wiegel.
- Лицензия SIL Open Font License 1.1.
- Оригинальный файл `UnifrakturMaguntia-Book.ttf` включён в исходники под именем `src/web/blackletter.ttf`. Данные шрифта сохранены без изменений.
- Полный текст лицензии находится в [licenses/font-OFL.txt](licenses/font-OFL.txt).
- При использовании встроенного шрифта экспорт добавляет текст OFL в проект обоев.

[Шрифт и сведения об авторах](https://github.com/google/fonts/tree/main/ofl/unifrakturmaguntia)

## Стартовый фон

Изображение `src/web/starter.jpg` в исходниках создано для проекта с помощью ImageGen и предоставляется вместе с проектом по MIT. В собранном приложении оно встроено в EXE.

## Microsoft .NET Framework Reference Assemblies

`System.Runtime.dll` извлекается из пакета `Microsoft.NETFramework.ReferenceAssemblies.net48` версии `1.0.3` и используется при компиляции. Сборка приложения содержит ссылку на системные компоненты .NET и Windows. В поставляемый EXE встраивается NAudio, а reference assembly остаётся в каталоге зависимостей сборки.

[Оригинальный пакет и его лицензия](https://www.nuget.org/packages/Microsoft.NETFramework.ReferenceAssemblies.net48/1.0.3)

## Windows, Wallpaper Engine и Open-Meteo

Windows и Wallpaper Engine устанавливаются пользователем отдельно и распространяются их правообладателями. Для погоды приложение обращается к Open-Meteo, а в модуле и экспортируемом проекте указана атрибуция.

[API Wallpaper Engine](https://docs.wallpaperengine.io/en/web/first/gettingstarted.html), [Open-Meteo](https://open-meteo.com/), [условия сервиса](https://open-meteo.com/en/terms)

## Пользовательские файлы

Old English Text MT загружается из локального файла пользователя или используется как установленный шрифт. Этот файл в репозиторий не включён. Поддержка шрифта в коде приложения сохраняется.

Для распространения своих загруженных шрифтов и изображений проверь их лицензии. Условия MIT для кода приложения не меняют права на такие файлы. [Разъяснения Microsoft о распространении шрифтов](https://learn.microsoft.com/en-us/typography/fonts/font-faq)
