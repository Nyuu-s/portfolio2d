This is a university project consisting of an application that performs image reconstruction, made with a classmate.

Our aim was to develop an application that can take an image as input and let the user select areas to be repainted, in order to reconstruct or erase elements of the image.

Our initial approach was to calculate the average of the surrounding pixels. We also discovered another method called Fast Marching Method (FMM) that promises significantly better results while remaining performant, but we didn't have time to implement it. To select an area to paint, just click on a pixel of the image and change the sensitivity (the color variance detection) using the mouse wheel.

![](inpainting.mp4)
